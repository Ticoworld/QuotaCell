"""Run the disposable-wallet faucet trial against Pudge; never contact a hosted faucet."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from local_trial import CKB, HERE, PUDGE, checked, inventory_outpoints, port, wait_for


RPC = 'https://testnet.ckb.dev'
INDEXER = RPC + '/indexer'
FUNDING = {
    ('0xf2606f4742ca7ad6c902652f36563a5af130ebc3f08ffc2232b28ec0ad3263c0', '0x0'),
    ('0x06bc0aaa49670ff3633ac14126347b48b78d3046cb0280ac4c943d075d4ba9a7', '0x0'),
}


def exchange(url, request):
    response = subprocess.run(['curl', '--silent', '--show-error', '--fail-with-body', '--max-time', '20',
                               '--header', 'content-type: application/json', '--data-binary', '@-', url],
                              input=json.dumps(request), capture_output=True, text=True, timeout=25)
    if response.returncode:
        raise OSError(f'Pudge {request["method"]} request failed: {response.stderr.strip()}')
    return json.loads(response.stdout)


def rpc(url, method, *params):
    reply = exchange(url, {'jsonrpc': '2.0', 'id': 1, 'method': method, 'params': params})
    if 'error' in reply:
        raise RuntimeError(reply['error'])
    return reply['result']


def poll_pudge(probe, seconds):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            result = probe()
            if result:
                return result
        except OSError:
            pass
        time.sleep(5)
    raise TimeoutError('Pudge evidence did not reach the required state')


def retry_read(command):
    for attempt in range(3):
        try:
            return command()
        except RuntimeError as error:
            if attempt == 2 or 'node RPC unavailable' not in str(error):
                raise
            time.sleep(3)


def point_key(point):
    return point['tx_hash'], hex(int(point['index'], 16))


def point(hash_, index):
    return {'tx_hash': hash_, 'index': hex(index)}


def guarded_rpc(allowed, attempts, run, reserved, bind_port=0):
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            request = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            try:
                if request['method'] == 'send_transaction':
                    tx = request['params'][0]
                    for item in tx['inputs']:
                        outpoint = item['previous_output']
                        assert point_key(outpoint) not in reserved, 'Reserved deployment outpoint'
                        cell = rpc(RPC, 'get_live_cell', outpoint, True)
                        assert cell['status'] == 'live', 'Trial input is no longer live'
                        if self.path != '/pocket':
                            assert point_key(outpoint) in allowed, 'Unapproved faucet input'
                            assert cell['cell']['output']['type'] is None
                            assert cell['cell']['data']['content'] == '0x', 'Funding input must be plain CKB'
                    if self.path == '/pocket':
                        assert any(json.loads(intent.read_text())['transaction'] == tx
                                   for intent in run.glob('*.intent.json')), 'Unrecorded Pocket transaction'
                    else:
                        attempts.append([item['previous_output'] for item in tx['inputs']])
                response = exchange(INDEXER if self.path == '/indexer' else RPC, request)
            except (AssertionError, OSError, RuntimeError) as error:
                response = {'jsonrpc': '2.0', 'id': request['id'],
                            'error': {'code': -32000, 'message': str(error)}}
            body = json.dumps(response).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(('127.0.0.1', bind_port), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', type=Path, required=True)
    parser.add_argument('--faucet-bin', type=Path, required=True)
    parser.add_argument('--report', type=Path, required=True)
    parser.add_argument('--ops-status', action='store_true', help='Reconcile the saved faucet-ops hashes without broadcasting')
    args = parser.parse_args()
    os.umask(0o077)
    run = args.run.resolve()
    lock_file = (run / 'public-trial.lock').open('a')
    fcntl.flock(lock_file, fcntl.LOCK_EX | fcntl.LOCK_NB)
    binaries = args.faucet_bin.resolve()
    faucet_dir = HERE / '../ckb-faucet-retricsu/faucet'
    actors = json.loads((run / 'actors.json').read_text())
    assert actors['owner']['lock']['args'] == '0xaad84fac78bc61cb6d9f0052ac75a2667aa0cc5e'
    assert rpc(RPC, 'get_block_hash', '0x0') == PUDGE
    assert rpc(RPC, 'get_blockchain_info')['chain'] == 'ckb_testnet'
    manifest = json.loads((HERE / '../QuotaCell/evidence/wo15/pudge-deployment.json').read_text())
    reserved = {(dep['outPoint']['txHash'], hex(dep['outPoint']['index'])) for dep in manifest['allDeps']}
    assert not FUNDING & reserved
    faucet_binary = (binaries / 'faucet').read_bytes()
    assert manifest['kdep']['outPoint']['txHash'].encode() in faucet_binary, 'Use the unmodified Pudge faucet binary'
    q = manifest['deployed']['Q']
    qcell = rpc(RPC, 'get_live_cell', point(q['txHash'], q['index']), True)
    assert qcell['status'] == 'live' and qcell['cell']['data']['hash'] == manifest['verification']['qDataHash']

    report = json.loads(args.report.read_text()) if args.report.exists() else {
        'chain': 'ckb_testnet', 'genesis': PUDGE, 'funding': sorted(FUNDING), 'sharedPolicy': q,
        'transactions': {}, 'inventory': {}, 'payouts': {}, 'rpcBroadcastInputs': [],
    }
    report['faucetBinarySha256'] = hashlib.sha256(faucet_binary).hexdigest()

    def save():
        pending = args.report.with_suffix('.pending.json')
        pending.write_text(json.dumps(report, indent=2) + '\n')
        pending.replace(args.report)

    if args.ops_status:
        evidence = run / 'public-ops'
        for tag in ('split-public', 'baseline-public'):
            record = json.loads((evidence / f'{tag}.json').read_text())
            endpoint = urlsplit(record['rpc'])
            assert endpoint.scheme == 'http' and endpoint.hostname == '127.0.0.1' and endpoint.port
            # The CLI status path uses its saved RPC URL. Restore that local URL
            # with an empty send allowlist and keep the original journal intact.
            server = guarded_rpc(set(), [], run, reserved, endpoint.port)
            try:
                command = [binaries / 'faucet-ops', 'status', '--tag', tag, '--wait', '0', '--evidence-dir', evidence]
                status = retry_read(lambda: checked(command)).strip()
                assert 'Committed' in status and report['transactions'][tag]['hash'] in status
                report.setdefault('opsStatus', {})[tag] = status
            finally:
                server.shutdown()
                server.server_close()
        save()
        return

    def receipt(hash_):
        result = rpc(RPC, 'get_transaction', hash_)
        if not result:
            return None
        status = result['tx_status']
        if status['status'] == 'rejected':
            raise RuntimeError(f'{hash_} rejected: {status.get("reason")}')
        if status['status'] != 'committed':
            return None
        assert rpc(RPC, 'get_block_hash', status['block_number']) == status['block_hash']
        return result

    def confirm(label, hash_):
        result = poll_pudge(lambda: receipt(hash_), seconds=420)
        tx = result['transaction']
        inputs = [item['previous_output'] for item in tx['inputs']]
        assert not reserved.intersection(map(point_key, inputs))
        if label == 'prepare':
            assert set(map(point_key, inputs)) == FUNDING
            for outpoint in inputs:
                parent = receipt(outpoint['tx_hash'])['transaction']
                i = int(outpoint['index'], 16)
                assert parent['outputs'][i]['type'] is None and parent['outputs_data'][i] == '0x'
        report['transactions'][label] = {'hash': hash_, 'block': int(result['tx_status']['block_number'], 16),
            'blockHash': result['tx_status']['block_hash'], 'inputs': inputs,
            'outputShannons': [int(item['capacity'], 16) for item in tx['outputs']]}
        save()
        print(f"{label} committed: {hash_}", flush=True)
        return result

    def mature(result, depth=4):
        status = result['tx_status']
        block = int(status['block_number'], 16)
        def scan():
            tip = rpc(INDEXER, 'get_indexer_tip')
            return tip and int(tip['block_number'], 16) >= block + depth and tip
        tip = poll_pudge(scan, seconds=420)
        assert rpc(RPC, 'get_block_hash', status['block_number']) == status['block_hash']
        assert rpc(RPC, 'get_block_hash', tip['block_number']) == tip['block_hash']
        return int(tip['block_number'], 16) - block

    environment = dict(os.environ, REFILL_SEND='1', REFILL_FEE_SHANNONS='500000',
                       REFILL_FUNDING_OUTPOINTS=','.join(f'{h}:{i}' for h, i in sorted(FUNDING)))
    allowed = set()
    gateway = guarded_rpc(allowed, report['rpcBroadcastInputs'], run, reserved)
    gateway_url = f'http://127.0.0.1:{gateway.server_port}'
    gateway_indexer = gateway_url + '/indexer'

    def refill(stage):
        intent = run / f'{stage}.intent.json'
        if not intent.exists():
            print(checked(['node', HERE / 'refill.mjs', stage, run, gateway_url + '/pocket', gateway_indexer],
                          env=environment), end='', flush=True)
        # An existing intent is reconciled by its original hash, never resent by this driver.
        return confirm(stage, json.loads(intent.read_text())['hash'])

    for stage in ('prepare', 'genesis', 'fund'):
        refill(stage)
    negative = [run / f'{label}.rejection.json' for label in ('over-limit', 'recipient')]
    if not any(path.exists() for path in negative):
        checked(['node', HERE / 'refill.mjs', 'negatives', run, gateway_url + '/pocket', gateway_indexer], env=environment)
    report['negativeDryRuns'] = [json.loads(path.read_text()) for path in negative]
    save()

    db = run / 'public-intake.sqlite'
    http = f'http://127.0.0.1:{port()}'
    ops_dir = run / 'public-ops'
    faucet = None

    def start_sender(enabled):
        nonlocal faucet
        if faucet:
            faucet.terminate()
            faucet.wait(timeout=20)
        flags = [] if enabled else ['--no-sender']
        with (run / 'public-faucet.log').open('a') as logs:
            faucet = subprocess.Popen([binaries / 'faucet', '--db', db, '--pudge-secrets', run / 'hot.json',
                '--addr', http.removeprefix('http://'), '--pudge-rpc', gateway_url, '--pudge-indexer', gateway_indexer,
                '--pudge-confirmations', '4', '--real-ckb', '--sender-poll-ms', '3500', *flags],
                cwd=faucet_dir, stdout=logs, stderr=logs)

        def ready():
            assert faucet.poll() is None, 'Disposable faucet exited'
            with urlopen(f'{http}/api/config', timeout=2) as response:
                return json.load(response)['mode'] == 'pudge-real'
        wait_for(ready)

    def submit_claim(role, request_id):
        claim = {'asset': 'ckb', 'address': actors[role]['address'], 'amount': 10000, 'request_id': request_id}
        request = Request(f'{http}/api/claims', json.dumps(claim).encode(), {'Content-Type': 'application/json'})
        with urlopen(request, timeout=8) as response:
            return json.load(response)

    def snapshot(label, role='hot'):
        data = json.loads(retry_read(lambda: checked([binaries / 'examples/inventory_snapshot', '--db', db,
            '--asset', 'ckb', '--secrets', run / f'{role}.json', '--rpc', gateway_url, '--indexer', gateway_indexer, '--json'])))
        entry, = data['reports']
        report['inventory'][label] = {key: entry[key] for key in ('indexer_tip_block', 'min_confirmations',
            'available_cells', 'unconfirmed_cells', 'queued_claims', 'max_fundable_queued_claims', 'in_flight_batches')}
        save()
        return entry

    def ops(*command):
        return checked([binaries / 'faucet-ops', *command, '--rpc', gateway_url, '--indexer', gateway_indexer,
                        '--db', db, '--evidence-dir', ops_dir])

    def maintenance(label, *command):
        intent = ops_dir / f'{label}.json'
        if not intent.exists():
            ops(*[value for value in command if value not in ('--send', '--sender-paused-ack')])
            ops(*command)
        hash_ = json.loads(intent.read_text())['tx_hash']
        result = confirm(label, hash_)
        try:
            report.setdefault('opsStatus', {})[label] = retry_read(lambda: ops('status', '--tag', label, '--wait', '0')).strip()
        except RuntimeError as error:
            if 'node RPC unavailable' not in str(error):
                raise
            report.setdefault('opsStatus', {})[label] = 'CLI RPC unavailable; canonical commitment verified separately'
        save()
        return result

    def settle(label, claim, required):
        def tracked():
            with urlopen(f'{http}/api/claims/{claim["id"]}', timeout=5) as response:
                row = json.load(response)
            if row.get('batch_status') == 'rejected':
                raise RuntimeError(f'{label} rejected: {row.get("rejection_reason")}')
            return row if row['status'] == 'confirmed' else None
        paid = poll_pudge(tracked, seconds=540)
        result = confirm(label, paid['tx_hash'])
        used = {point_key(item) for item in report['transactions'][label]['inputs']}
        assert required <= used
        assert int(result['transaction']['outputs'][0]['capacity'], 16) == 10000 * CKB
        report['payouts'][label] = paid
        save()
        return result, used

    try:
        start_sender(False)
        first_claim = submit_claim('other', 'qcn4-pudge-trial-01')
        if not (run / 'refill.intent.json').exists():
            assert not snapshot('before')['available_cells']
        first = refill('refill')
        first_hash = first['transaction']['hash']
        split_label = 'split-public'
        if not (ops_dir / f'{split_label}.json').exists():
            mature(first, 0)
            shallow = snapshot('refill_at_visibility')
            depth = shallow['indexer_tip_block'] - report['transactions']['refill']['block']
            if depth < 4:
                assert shallow['unconfirmed_cells'] == 1 and shallow['max_fundable_queued_claims'] == 0
            mature(first)
            entry = snapshot('refill_mature')
            assert inventory_outpoints(entry['available_cells']) == {f'{first_hash[2:]}:2'}
        allowed.add((first_hash, '0x2'))
        split = maintenance(split_label, 'split', '--secrets', run / 'hot.json', '--input', f'{first_hash}:2',
                            '--outputs', '5000,5000', '--tag', split_label, '--send', '--sender-paused-ack')
        split_hash = split['transaction']['hash']
        assert report['transactions'][split_label]['outputShannons'][:2] == [5000 * CKB] * 2
        assert rpc(RPC, 'get_live_cell', point(first_hash, 2), False)['status'] != 'live'

        # The baseline uses only the already separated source wallet output.
        prepare_hash = report['transactions']['prepare']['hash']
        allowed.add((prepare_hash, '0x1'))
        baseline_label = 'baseline-public'
        baseline = maintenance(baseline_label, 'replenish', '--secrets', run / 'source.json', '--to', actors['baseline']['address'],
                               '--asset', 'ckb', '--outputs', '10062,10062', '--tag', baseline_label, '--send')
        assert report['transactions'][baseline_label]['inputs'] == [point(prepare_hash, 1)]
        assert report['transactions'][baseline_label]['outputShannons'][:2] == [10062 * CKB] * 2
        mature(split)
        split_points = {(split_hash, hex(i)) for i in range(3)}
        assert len(split['transaction']['outputs']) == 3
        allowed.update(split_points)
        start_sender(True)
        first_payout, first_used = settle('sender_split', first_claim, split_points)
        change = (first_payout['transaction']['hash'], '0x1')
        allowed.add(change)
        second = refill('refill2')
        second_input = (second['transaction']['hash'], '0x2')
        allowed.add(second_input)
        second_claim = submit_claim('second', 'qcn4-pudge-trial-02')
        second_payout, second_used = settle('sender_refill2', second_claim, {second_input})
        assert first_used.isdisjoint(second_used)
        change_output = second_payout['transaction']['outputs'][1]
        assert change_output['lock']['args'] == actors['hot']['lock']['args']
        mature(second_payout)
        final = snapshot('payouts_reconciled')
        assert final['queued_claims'] == 0 and not final['in_flight_batches']
        mature(baseline)
        assert len(snapshot('baseline_mature', 'baseline')['available_cells']) == 2
        for stage in ('revoke', 'close'):
            refill(stage)
        report['result'] = 'passed'
        save()
    finally:
        if faucet:
            faucet.terminate()
            faucet.wait(timeout=20)
        gateway.shutdown()
        gateway.server_close()
        save()


if __name__ == '__main__':
    main()
