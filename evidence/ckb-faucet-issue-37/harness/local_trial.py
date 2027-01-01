"""Isolated CKB node and real faucet CLI/inventory binaries. No public requests."""
import argparse
import json
import os
from pathlib import Path
import re
import socket
import sqlite3
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen


HERE = Path(__file__).resolve().parent
PUDGE = '0x10639e0895502b5688a6be8cf69460d76541bfa4821629d86d62ba0aae3f9606'
CKB = 100_000_000


def checked(args, *, timeout=120, **options):
    proc = subprocess.run([str(arg) for arg in args], text=True, stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT, timeout=timeout, **options)
    if proc.returncode:
        raise RuntimeError(f'{args[0]} exit {proc.returncode}: {proc.stdout}')
    return proc.stdout


def exchange(url, data):
    request = Request(url, json.dumps(data).encode(), {'Content-Type': 'application/json'})
    with urlopen(request, timeout=20) as response:
        return json.load(response)


def rpc(url, method, *params):
    reply = exchange(url, {'jsonrpc': '2.0', 'id': 1, 'method': method, 'params': params})
    if 'error' in reply:
        raise RuntimeError(reply['error'])
    return reply['result']


def port():
    with socket.socket() as server:
        server.bind(('127.0.0.1', 0))
        return server.getsockname()[1]


def proxy(upstream, identity_fixture):
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            request = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            result = exchange(upstream, request)
            method = request['method']
            # Only the faucet tools see these two Pudge identity fixtures.
            if identity_fixture and method == 'get_blockchain_info':
                result['result']['chain'] = 'ckb_testnet'
            if identity_fixture and method == 'get_block_hash' and request['params'] == ['0x0']:
                result['result'] = PUDGE
            if method == 'send_transaction':
                self.server.broadcasts.append(result.get('result'))
            if method == 'send_transaction' and self.server.drop_next and 'result' in result:
                self.server.drop_next = False
                self.server.dropped.append(result['result'])
                self.close_connection = True
                return
            body = json.dumps(result).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    server.drop_next = False
    server.dropped = []
    server.broadcasts = []
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}'


def wait_for(probe, seconds=30):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            result = probe()
            if result:
                return result
        except OSError:
            pass
        time.sleep(0.15)
    raise RuntimeError('Timed out waiting for isolated fixture')


def faucet_outpoint(hash_, index):
    return f'{hash_.removeprefix("0x")}:{index}'


def inventory_outpoints(cells):
    return {item['outpoint'].removeprefix('0x') for item in cells}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ckb', required=True, type=Path)
    parser.add_argument('--run', required=True, type=Path)
    parser.add_argument('--faucet-bin', type=Path, help='Cargo target/debug directory with faucet, faucet-ops and examples/inventory_snapshot')
    parser.add_argument('--report', required=True, type=Path)
    parser.add_argument('--resume', type=Path, help='Saved report at refill_depth_0 for the existing --run node')
    parser.add_argument('--sender-bin', type=Path, help='Faucet binary built with the local sighash dep group')
    parser.add_argument('--funding-dry-run', action='store_true', help='Dry-run the exact two-input public funding layout on isolated CKB')
    parser.add_argument('--verify-replacement', action='store_true', help='Replace Q and exercise the same Pocket on isolated CKB')
    args = parser.parse_args()
    os.umask(0o077)
    assert args.ckb.is_file() and not args.report.exists()
    assert args.run.exists() == bool(args.resume)
    assert not args.resume or args.faucet_bin
    assert not args.funding_dry_run or not (args.resume or args.faucet_bin)
    assert not args.verify_replacement or not (args.resume or args.faucet_bin or args.funding_dry_run)
    ckb_version = checked([args.ckb, '--version']).strip()
    assert ckb_version.startswith('ckb 0.210.0'), ckb_version
    run = args.run.resolve()
    script = HERE / 'refill.mjs'
    if not args.resume:
        checked(['node', script, 'wallets', run])
    actors = json.loads((run / 'actors.json').read_text())
    lock = actors['owner']['lock']
    node_dir = run / 'node'
    config = node_dir / 'ckb.toml'
    report = {'ckb_version': ckb_version, 'environment': 'isolated ckb_dev', 'transactions': {}, 'inventory': {}}
    if args.resume:
        report = json.loads(args.resume.read_text())
        assert report['ckb_version'] == ckb_version and report['environment'] == 'isolated ckb_dev'
        assert set(report['inventory']) == {'before', 'refill_depth_0'}
        assert set(report['transactions']) == {'deploy', 'prepare', 'genesis', 'fund', 'refill'}
        body = config.read_text()
        rpc_port = int(re.search(r'^listen_address = "127\.0\.0\.1:(\d+)"$', body, re.M)[1])
    else:
        node_dir.mkdir()
        rpc_port, p2p_port = port(), port()
        checked([args.ckb, '-C', node_dir, 'init', '--chain', 'dev', '--ba-arg', lock['args'],
                 '--rpc-port', rpc_port, '--p2p-port', p2p_port])
        spec = node_dir / 'specs/dev.toml'
        body = spec.read_text()
        amounts = [10000 * CKB, 5_542_202_000_000] if args.funding_dry_run else [120000 * CKB]
        grant = ''.join(f'[[genesis.issued_cells]]\ncapacity = {capacity}\n'
                        f'lock.code_hash = "{lock["codeHash"]}"\nlock.args = "{lock["args"]}"\n'
                        'lock.hash_type = "type"\n\n' for capacity in amounts)
        spec.write_text(body[:body.index('# Burn')] + grant + body[body.index('[params]'):])
        body = config.read_text()
        lines = {
            'listen_addresses': f'["/ip4/127.0.0.1/tcp/{p2p_port}"]',
            'max_outbound_peers': '0', 'discovery_local_address': 'false',
            'modules': '["Net", "Pool", "Miner", "Chain", "Stats", "Experiment", "IntegrationTest", "Indexer"]',
        }
        for name, value in lines.items():
            body, n = re.subn(rf'^{name} = .*$', f'{name} = {value}', body, flags=re.M)
            assert n == 1, name
        config.write_text(body)
    assert re.search(r'^bootnodes = \[\]$', body, re.M)
    assert re.search(r'^listen_addresses = \["/ip4/127\.0\.0\.1/tcp/\d+"\]$', body, re.M)
    assert re.search(r'^max_outbound_peers = 0$', body, re.M)
    url = f'http://127.0.0.1:{rpc_port}'
    args.report.parent.mkdir(parents=True, exist_ok=True)
    def checkpoint():
        args.report.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n')

    with (run / 'node.log').open('a') as log:
        node = subprocess.Popen([args.ckb, '-C', node_dir, 'run'], stdout=log, stderr=log)
        fixture = direct = faucet = None
        try:
            wait_for(lambda: rpc(url, 'get_tip_header'))
            rpc(url, 'set_network_active', False)
            genesis = rpc(url, 'get_block_by_number', '0x0')
            assert not args.resume or report['genesis'] == genesis['header']['hash']
            report['genesis'] = genesis['header']['hash']
            assert report['genesis'] != PUDGE
            group = genesis['transactions'][1]
            dep = {'out_point': {'tx_hash': group['hash'], 'index': '0x0'}, 'dep_type': 'dep_group'}
            (run / 'kdep.json').write_text(json.dumps(dep))
            kdep = {'outPoint': {'txHash': group['hash'], 'index': 0}, 'depType': 'depGroup'}
            (run / 'local-config.json').write_text(json.dumps({'kdep': kdep}))
            if args.funding_dry_run:
                wait_for(lambda: rpc(url, 'get_indexer_tip'))
                env = dict(os.environ, REFILL_LOCAL='1', REFILL_FEE_SHANNONS='500000')
                report['funding_dry_run'] = json.loads(checked(['node', script, 'funding-dry-run', run, url], env=env))
                report['result'] = 'passed'
                checkpoint()
                return
            direct, direct_url = proxy(url, False)

            def committed(hash_):
                current = rpc(url, 'get_transaction', hash_)
                if not current or current['tx_status']['status'] != 'committed':
                    return None
                header = rpc(url, 'get_header', current['tx_status']['block_hash'])
                assert rpc(url, 'get_block_hash', header['number']) == header['hash']
                tx = current['transaction']
                inputs = [entry['previous_output'] for entry in tx['inputs']]
                capacities = [int(out['capacity'], 16) for out in tx['outputs']]
                total_in = sum(int(rpc(url, 'get_transaction', point['tx_hash'])['transaction']['outputs']
                                   [int(point['index'], 16)]['capacity'], 16) for point in inputs)
                return {'hash': hash_, 'block_height': int(header['number'], 16), 'block_hash': header['hash'],
                        'inputs': inputs, 'output_capacities_shannons': capacities, 'fee_shannons': total_in - sum(capacities)}

            def mine(hash_):
                for _ in range(23):
                    result = committed(hash_)
                    if result:
                        return result
                    time.sleep(0.25)
                    rpc(url, 'generate_block')
                raise RuntimeError(f'{hash_} did not commit')

            def refill(stage, drop=False):
                command = ['node', script, stage, run, direct_url if drop else url]
                env = dict(os.environ, REFILL_LOCAL='1')
                if drop:
                    direct.drop_next = True
                    proc = subprocess.run(command, env=env, capture_output=True, text=True, timeout=90)
                    assert proc.returncode and 'fetch failed' in proc.stderr, proc.stderr
                else:
                    print(checked(command, env=env), end='', flush=True)
                if stage == 'negatives':
                    report['negative_cases'] = [json.loads((run / f'{case}.rejection.json').read_text()) for case in ('over-limit', 'recipient')]
                else:
                    intent = json.loads((run / f'{stage}.intent.json').read_text())
                    hash_ = intent['hash']
                    if drop:
                        assert direct.dropped == [hash_]
                        status = checked(['node', script, 'status', run, url], env=env)
                        assert hash_ in status
                    report['transactions'][stage] = mine(hash_)
                    if drop:
                        report['quota_recovery'] = {'dropped_submission_response': hash_, 'same_hash_committed': True, 'resubmissions': 0}
                checkpoint()

            if args.resume:
                for label, saved in report['transactions'].items():
                    current = committed(saved['hash'])
                    assert current and all(current[key] == value for key, value in saved.items()), label
                    report['transactions'][label] = current
                report['resumed_existing_chain'] = True
            else:
                for stage in ('deploy', 'prepare', 'genesis', 'fund', 'negatives'):
                    refill(stage)
            if args.verify_replacement:
                old_code = {'tx_hash': report['transactions']['deploy']['hash'], 'index': '0x2'}
                policy = {'tx_hash': report['transactions']['genesis']['hash'], 'index': '0x0'}
                fund = {'tx_hash': report['transactions']['fund']['hash'], 'index': '0x0'}
                before = [rpc(url, 'get_live_cell', outpoint, True) for outpoint in (old_code, policy, fund)]
                assert all(cell['status'] == 'live' for cell in before)
                refill('replace-policy')
                new_code = {'tx_hash': report['transactions']['replace-policy']['hash'], 'index': '0x0'}
                replacement = rpc(url, 'get_live_cell', new_code, True)
                assert replacement['status'] == 'live' and replacement['cell']['data'] == before[0]['cell']['data']
                assert rpc(url, 'get_live_cell', old_code, False)['status'] != 'live'
                for outpoint, saved in zip((policy, fund), before[1:], strict=True):
                    assert rpc(url, 'get_live_cell', outpoint, True) == saved
                report['replacement'] = {'spent_code': old_code, 'live_code': new_code,
                                         'policy_preserved': policy, 'fund_preserved': fund,
                                         'code_hash': replacement['cell']['data']['hash']}
            if args.faucet_bin:
                fixture, test_url = proxy(url, True)
                bin_dir = args.faucet_bin.resolve()
                db = run / 'intake-real.sqlite'
                assert not db.exists(), 'Use a fresh database for the real-mode trial'
                http = f'http://127.0.0.1:{port()}'
                sender_bin = args.sender_bin
                if sender_bin is None:
                    sender_bin = run / 'faucet-fixture'
                    checked(['bash', HERE / 'build_local_sender.sh', run, bin_dir.parent, sender_bin], timeout=900)
                assert sender_bin.is_file()

                def start_faucet(binary, *flags):
                    with (run / 'faucet.log').open('a') as logs:
                        child = subprocess.Popen([binary, '--db', db, '--pudge-secrets', run / 'hot.json',
                                                  '--addr', http.removeprefix('http://'), '--pudge-rpc', test_url,
                                                  '--pudge-indexer', test_url, '--pudge-confirmations', '4', '--real-ckb', *flags],
                                                 cwd=HERE / '../ckb-faucet-retricsu/faucet', stdout=logs, stderr=logs)
                    return child

                def ready():
                    assert faucet.poll() is None, f'faucet exited with {faucet.returncode}'
                    with urlopen(f'{http}/api/config', timeout=2) as response:
                        return json.load(response)['mode'] == 'pudge-real'

                def claim_status(id_):
                    with urlopen(f'{http}/api/claims/{id_}', timeout=5) as response:
                        return json.load(response)

                def submit_claim(role, request_id):
                    claim = {'asset': 'ckb', 'address': actors[role]['address'], 'amount': 10000, 'request_id': request_id}
                    request = Request(f'{http}/api/claims', json.dumps(claim).encode(), {'Content-Type': 'application/json'})
                    with urlopen(request, timeout=5) as response:
                        result = json.load(response)
                    assert result['status'] == 'queued' and not result['deduped']
                    return result

                faucet = start_faucet(sender_bin.resolve(), '--no-sender')
                wait_for(ready)
                if args.resume:
                    old_db = (run / 'intake.sqlite').as_uri() + '?mode=ro'
                    with sqlite3.connect(old_db, uri=True) as saved_db:
                        assert saved_db.execute('SELECT id, status FROM claims').fetchall() == [(report['claim']['id'], 'queued')]
                        assert saved_db.execute('SELECT count(*) FROM batches').fetchone() == (0,)
                    report['previous_intake'] = 'Saved intake was mock-mode; the queued request was replayed into a fresh real-mode SQLite database.'
                report['claim'] = submit_claim('other', 'qcn4-intake-local-01')

                def index_to(height):
                    wait_for(lambda: int(rpc(url, 'get_indexer_tip')['block_number'], 16) >= height)

                def advance_to(height):
                    while int(rpc(url, 'get_tip_header')['number'], 16) < height:
                        rpc(url, 'generate_block')
                    index_to(height)

                def inventory(label, role='hot'):
                    result = json.loads(checked([bin_dir / 'examples/inventory_snapshot', '--db', db,
                                                 '--asset', 'ckb', '--secrets', run / f'{role}.json',
                                                 '--rpc', test_url, '--indexer', test_url, '--json']))
                    result, = result['reports']
                    report['inventory'][label] = {key: result[key] for key in ('indexer_tip_block', 'min_confirmations',
                        'available_cells', 'unconfirmed_cells', 'queued_claims', 'max_fundable_queued_claims', 'in_flight_batches')}
                    checkpoint()
                    return result

                def ops(*command, exit_code=0):
                    argv = [bin_dir / 'faucet-ops', *command, '--rpc', test_url, '--indexer', test_url,
                            '--cell-dep-file', run / 'kdep.json', '--db', db, '--evidence-dir', run / 'ops']
                    proc = subprocess.run(list(map(str, argv)), capture_output=True, text=True, timeout=60)
                    assert proc.returncode == exit_code, (command[0], proc.returncode, proc.stdout, proc.stderr)
                    return proc.stdout + proc.stderr

                if not args.resume:
                    advance_to(int(rpc(url, 'get_tip_header')['number'], 16) + 4)
                    assert inventory('before')['max_fundable_queued_claims'] == 0
                    refill('refill', drop=True)
                first = report['transactions']['refill']
                index_to(first['block_height'])
                shallow = inventory('refill_depth_0')
                assert shallow['indexer_tip_block'] == first['block_height']
                assert shallow['unconfirmed_cells'] == 1 and shallow['available_cells'] == [] and shallow['max_fundable_queued_claims'] == 0
                output_id = faucet_outpoint(first['hash'], 2)
                cli = ops('cells', '--secrets', run / 'hot.json')
                assert any(line.split()[:1] == [output_id] and 'spendable=false' in line for line in cli.splitlines()), cli
                report['cells_at_depth_0'] = cli
                advance_to(first['block_height'] + 3)
                shallow = inventory('refill_depth_3')
                assert shallow['indexer_tip_block'] == first['block_height'] + 3
                assert shallow['unconfirmed_cells'] == 1 and shallow['available_cells'] == [] and shallow['max_fundable_queued_claims'] == 0
                advance_to(first['block_height'] + 4)
                mature = inventory('refill_depth_4')
                assert mature['indexer_tip_block'] == first['block_height'] + 4 and mature['unconfirmed_cells'] == 0
                assert inventory_outpoints(mature['available_cells']) == {output_id} and mature['max_fundable_queued_claims'] == 1
                cli = ops('cells', '--secrets', run / 'hot.json')
                assert any(line.split()[:1] == [output_id] and 'spendable=true' in line for line in cli.splitlines()), cli
                report['cells_at_depth_4'] = cli

                split = ['split', '--secrets', run / 'hot.json', '--input', output_id, '--outputs', '5000,5000', '--tag', 'refill-split']
                report['split_dry_run'] = ops(*split)
                assert not (run / 'ops/refill-split.json').exists()
                ops(*split, '--send', '--sender-paused-ack')
                split_hash = json.loads((run / 'ops/refill-split.json').read_text())['tx_hash']
                report['transactions']['faucet_ops_split'] = mine(split_hash)
                assert report['transactions']['faucet_ops_split']['inputs'] == [{'tx_hash': first['hash'], 'index': '0x2'}]
                assert rpc(url, 'get_live_cell', {'tx_hash': first['hash'], 'index': '0x2'}, True)['status'] != 'live'
                report['split_status'] = ops('status', '--tag', 'refill-split', '--wait', '0')
                split_tx = report['transactions']['faucet_ops_split']
                assert split_tx['output_capacities_shannons'][:2] == [5000 * CKB] * 2
                index_to(split_tx['block_height'])
                after_split = inventory('split_depth_0')
                assert after_split['unconfirmed_cells'] == 3 and not after_split['available_cells']
                advance_to(split_tx['block_height'] + 4)
                split_cells = {faucet_outpoint(split_hash, i) for i in range(3)}
                mature = inventory('split_depth_4')
                assert inventory_outpoints(mature['available_cells']) == split_cells

                def restart_sender():
                    nonlocal faucet
                    faucet.terminate()
                    faucet.wait(timeout=15)
                    faucet = start_faucet(sender_bin.resolve(), '--sender-poll-ms', '250')
                    wait_for(ready)

                def settle_claim(label, id_, role, required_inputs):
                    def broadcast():
                        claim = claim_status(id_)
                        return claim if claim['status'] == 'broadcast' else None

                    pending = wait_for(broadcast)
                    hash_ = '0x' + pending['tx_hash'].removeprefix('0x')
                    in_flight = inventory(f'{label}_broadcast')
                    batch, = in_flight['in_flight_batches']
                    occupied = inventory_outpoints(batch['occupied_inputs'])
                    assert hash_.removeprefix('0x') == batch['tx_hash'].removeprefix('0x')
                    assert required_inputs <= occupied
                    assert occupied.isdisjoint(inventory_outpoints(in_flight['available_cells']))
                    restart_sender()
                    report['transactions'][label] = mine(hash_)
                    tx = rpc(url, 'get_transaction', hash_)['transaction']
                    inputs = {faucet_outpoint(item['tx_hash'], int(item['index'], 16)) for item in report['transactions'][label]['inputs']}
                    assert inputs == occupied
                    recipient, change = tx['outputs']
                    for out, wallet in [(recipient, role), (change, 'hot')]:
                        assert all(out['lock'][key] == actors[wallet]['lock'][js] for key, js in
                                   [('code_hash', 'codeHash'), ('hash_type', 'hashType'), ('args', 'args')])
                        assert out['type'] is None
                    assert int(recipient['capacity'], 16) == 10000 * CKB and tx['outputs_data'] == ['0x', '0x']

                    def confirmed_claim():
                        claim = claim_status(id_)
                        return claim if claim['status'] == 'confirmed' else None

                    confirmed = wait_for(confirmed_claim)
                    assert confirmed['tx_hash'] == pending['tx_hash'] and confirmed['batch_status'] == 'confirmed'
                    assert fixture.broadcasts.count(hash_) == 1
                    advance_to(report['transactions'][label]['block_height'] + 4)
                    reconciled = inventory(f'{label}_confirmed')
                    assert reconciled['queued_claims'] == 0 and not reconciled['in_flight_batches']
                    assert faucet_outpoint(hash_, 1) in inventory_outpoints(reconciled['available_cells'])
                    report.setdefault('sender_reconciliation', {})[label] = {
                        'claim': confirmed, 'inputs': sorted(inputs), 'broadcast_count': 1,
                        'restart_while_broadcast': True, 'change_returned_to_hot_wallet': True}
                    checkpoint()
                    return inputs

                restart_sender()
                first_inputs = settle_claim('sender_split', report['claim']['id'], 'other', split_cells)
                refill('refill2')
                second_tx = report['transactions']['refill2']
                second_claim = submit_claim('second', 'qcn4-intake-local-02')
                assert inventory('refill2_depth_0')['max_fundable_queued_claims'] == 0
                advance_to(second_tx['block_height'] + 4)
                second_inputs = settle_claim('sender_refill2', second_claim['id'], 'second',
                                             {faucet_outpoint(second_tx['hash'], 2)})
                assert first_inputs.isdisjoint(second_inputs)
                with sqlite3.connect(db.as_uri() + '?mode=ro', uri=True) as read_db:
                    assert read_db.execute('SELECT count(*) FROM batches').fetchone() == (2,)
                    assert read_db.execute("SELECT count(*) FROM claims WHERE status = 'confirmed'").fetchone() == (2,)

                replen = ['replenish', '--secrets', run / 'source.json', '--to', actors['baseline']['address'],
                          '--asset', 'ckb', '--outputs', '10062,10062', '--tag', 'baseline']
                report['baseline_dry_run'] = ops(*replen)
                assert not (run / 'ops/baseline.json').exists()
                fixture.drop_next = True
                report['baseline_lost_response'] = ops(*replen, '--send', exit_code=1)
                replen_hash = json.loads((run / 'ops/baseline.json').read_text())['tx_hash']
                assert fixture.dropped == [replen_hash]
                report['baseline_precommit_status'] = ops('status', '--tag', 'baseline', '--wait', '0', exit_code=3)
                report['transactions']['faucet_ops_baseline'] = mine(replen_hash)
                report['baseline_status'] = ops('status', '--tag', 'baseline', '--wait', '0')
                advance_to(report['transactions']['faucet_ops_baseline']['block_height'] + 4)
                baseline = inventory('baseline_depth_4', 'baseline')
                assert len(baseline['available_cells']) == 2
                report['faucet_fixture'] = 'Proxy translates only the faucet chain name and genesis identity. Sender binary from 137db56 uses the local sighash dep group. All transactions use normal isolated node validation.'
                checkpoint()
            else:
                refill('refill', drop=True)
                refill('refill2')
            for stage in ('revoke', 'close'):
                refill(stage)
            if args.verify_replacement:
                for label in ('refill', 'refill2', 'revoke', 'close'):
                    tx = rpc(url, 'get_transaction', report['transactions'][label]['hash'])['transaction']
                    assert any(dep['out_point'] == new_code for dep in tx['cell_deps'])
                    assert all(dep['out_point'] != old_code for dep in tx['cell_deps'])
                assert report['transactions']['refill']['inputs'][0] == policy
            revoke_tx = rpc(url, 'get_transaction', report['transactions']['revoke']['hash'])['transaction']
            assert bytes.fromhex(revoke_tx['outputs_data'][0][2:])[7] == 2
            close_tx = rpc(url, 'get_transaction', report['transactions']['close']['hash'])['transaction']
            assert close_tx['outputs_data'][0].startswith('0x51435434')
            assert int(close_tx['outputs'][1]['capacity'], 16) == 376 * CKB
            assert close_tx['outputs'][1]['lock']['args'] == actors['owner']['lock']['args']
            report['result'] = 'passed'
            checkpoint()
        finally:
            for server in (direct, fixture):
                if server:
                    server.shutdown()
                    server.server_close()
            for child in (faucet, node):
                if child and child.poll() is None:
                    child.terminate()
                    try:
                        child.wait(timeout=15)
                    except subprocess.TimeoutExpired:
                        child.kill()
                        child.wait()


if __name__ == '__main__':
    main()
