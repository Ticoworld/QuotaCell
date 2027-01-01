# Reproduction and evidence for Issue #37

## What the records establish

The first refill was committed on-chain and visible to the indexer at depth 2. It was below the faucet’s four-block confirmation threshold and was not yet eligible for spending. At depth 4 it entered `available_cells` and made one queued claim fundable. The reports retain the original API field name `unconfirmed_cells` for cells below the configured threshold.

The trial used a disposable faucet instance with its own SQLite database. It exercised a hot-wallet split, a separate two-output `faucet-ops replenish` baseline, two native CKB payouts with disjoint inputs, revocation and Pocket closure. Neither cWBTC compatibility nor its token-cell capacity handling was exercised. On the public network the two policy rejection cases were dry runs. On the isolated chain they were node submissions rejected by the policy script.

The two-endpoint recheck found the byte-identical replacement policy, supporting code cells and signer dependencies live at the recorded tip. Keep deployment cells outside wallet funding selection. Application guards protect the paths that enforce them. External wallet selection is controlled separately. [Published incident and recovery](https://github.com/Ticoworld/QuotaCell/issues/3#issuecomment-8283435218)

The published JSON preserves transaction evidence and substitutes placeholders for local paths and the ephemeral loopback address in CLI transcripts. The bundle excludes signed transaction journals, databases, wallet dumps and compiled fixtures.

## Verify the existing Pudge trial

Run from the published evidence directory with Node.js 22 or later. The verifier uses read-only RPC methods and requires no wallet, signing, installs, or faucet process.

```bash
node verify-pudge.mjs
```

Each endpoint must return the Pudge genesis and all 11 transactions in canonical blocks, with the recorded input outpoints and output capacities. The script also checks the live A, F, and Q code cells, the signer dep group and both members, and the full SHA-256 of the 23,600-byte replacement Q. Compare the result with [the saved two-endpoint recheck](pudge-rpc-recheck.json). A later recheck may report a different tip or dependency status.

- [Completed public lifecycle](pudge-public-trial.json) contains inventory snapshots, payout input sets, fees, tagged CLI reconciliation, and the two invalid public dry runs.
- [Completed isolated lifecycle](isolated-lifecycle-03.json) contains the invalid local-node submissions, forced response loss, controlled sender restarts, and reconciliation. The [initial checkpoint](local-trial-results.json) and [partial continuation](isolated-lifecycle-results.json) are retained for provenance. The [isolated replacement exercise](isolated-policy-replacement.json) was a separate run.
- The older public-backed standalone faucet restart regression failed while the original policy dependency was spent. The report does not establish the outcome of that standalone regression against the replacement. The published recovery record gives the separate beta qualification. [QuotaCell incident and recovery](https://github.com/Ticoworld/QuotaCell/issues/3#issuecomment-8283435218)

## Replay the isolated lifecycle

Use Linux or WSL with a Linux-native private run directory, CKB 0.210.0, Python 3, Node.js 22+, npm, and Rust/Cargo. Use sibling scratch checkouts named `QuotaCell`, `ckb-faucet-retricsu`, and `QuotaCell-faucet-experiment`. The faucet base is [137db5633d1f08530ab5ed0292360e9d74084b22](https://github.com/ckb-devrel/ckb-faucet/tree/137db5633d1f08530ab5ed0292360e9d74084b22). The QuotaCell source checkout used for the helpers is [17deeda4600759ad7106475b70fc0bb0525cc299](https://github.com/Ticoworld/QuotaCell/tree/17deeda4600759ad7106475b70fc0bb0525cc299). Use the replacement manifest shipped here. Compiled fixtures are omitted. Follow the pinned [dependency instructions](https://github.com/Ticoworld/QuotaCell/blob/7755063d5433126850cf378cdb610ab0812e9d9c/docs/DEPENDENCIES.md#manual-fat-setup-for-full-replay) to provide the exact `always-success` and `proxy` bytes. This native CKB replay needs neither the xUDT fixture nor copied signer files. The isolated runner uses the signer dependency from its own node genesis.

Build `policy/build/allowance-native-v2` in the scratch QuotaCell checkout with `python3 policy/build_q_native_v2.py` (Clang 18.1.3 and rust-lld 22.1.8 were recorded for the original build). Verify that its SHA-256 and CKB data hash match `verification.qSha256` and `verification.qDataHash` in the [replacement manifest](pudge-beta-restored-deployment.json). If the output differs, the exact reviewed bytes are available as `cell.data.content` from a read-only Pudge `get_live_cell` request for the manifest’s policy outpoint with the data flag set. Decode the hex into the scratch build path and verify both hashes.

From the scratch `QuotaCell-faucet-experiment` directory, set `bundle` to the absolute path of the published evidence directory. The command creates disposable keys in the private run directory.

```bash
umask 077
cp "$bundle"/harness/{local_trial.py,build_local_sender.sh,refill.mjs,public_trial.py} .
install -D "$bundle/pudge-beta-restored-deployment.json" ../QuotaCell/evidence/wo15/pudge-deployment.json
npm ci --prefix ../QuotaCell/examples/local-chain

manifest=../ckb-faucet-retricsu/faucet/Cargo.toml
target="$HOME/faucet-isolated-target"
CARGO_TARGET_DIR="$target" cargo build --locked --manifest-path "$manifest" \
  --features local-mock --bins --example inventory_snapshot
python3 local_trial.py --ckb /absolute/path/to/ckb-0.210.0 \
  --faucet-bin "$target/debug" --run "$HOME/quotacell-isolated-review" \
  --report isolated-replay.json
```

The isolated faucet adapter maps chain identity for the faucet and supplies the dev-chain signer dep group. The actual loopback node validates scripts, records transaction status, mines blocks, and indexes cells. The local sender is built from a temporary copy of faucet upstream with the local sighash dependency. The runner starts with fresh state, so the new transaction hashes will differ. Keep the private run directory and signed intent files outside any shared evidence bundle.

## Reproduce the public procedure after separate authorization

Reuse the read-only verifier to audit the completed run. The supplied `public_trial.py` is the recorded orchestration reference. Its funding outpoints and wallet identity are pinned to the historical run, and those funding outputs have already been spent. For a new run, use a fresh disposable run directory and SQLite database and follow the stage order below with newly approved inputs. The historical Python runner shows the exact RPC allowlist, sender flags, inventory commands and checks.

1. Build the stock faucet from the pinned checkout using the command above with a **separate** `CARGO_TARGET_DIR`. Confirm both Pudge endpoints agree on the live manifest. In the scratch experiment directory, use `node refill.mjs wallets "$run"` to create disposable roles in a fresh directory on the Linux filesystem. Independently verify each nominated owner funding outpoint is live and at least four blocks deep, has the expected owner lock, has no type script and empty data, and is outside all reserved deployment outpoints. Use the original guard pattern to allow only explicitly reviewed trial inputs and to reject any reserved deployment outpoint at broadcast time.
2. Run `node refill.mjs preflight "$run" "$pudge_rpc" "$pudge_indexer"`. The recorded preparation budget was 41,761.02 CKB with Q already live, and the two approved funding inputs totaled 42,000 CKB. Set `REFILL_FUNDING_OUTPOINTS` to the comma-separated approved `tx_hash:index` values. Use `node refill.mjs <stage> "$run" "$pudge_rpc" "$pudge_indexer"` per stage. Set `REFILL_SEND=1` only for approved sending stages. Start with `prepare`, `genesis`, and `fund`, checking each result through the `status` operation before continuing. Keep the same private run directory. A written intent is reconciled by its original hash if the response is lost.
3. Run the `negatives` stage for Pudge dry runs. Start the disposable faucet with `--real-ckb --pudge-confirmations 4 --no-sender`. Queue a claim with `POST /api/claims` using `asset: "ckb"`, the disposable recipient address, `amount: 10000` and a unique `request_id`. Run `refill`, then snapshot inventory below and at the confirmation gate. Use its output 2 for `faucet-ops split` with the hot-wallet secret, a unique tag, and `--outputs 5000,5000`. Dry-run first. After approval use `--send --sender-paused-ack` in the maintenance window.
4. Run the separate baseline with `faucet-ops replenish --asset ckb --outputs 10062,10062`, the disposable source secret, the separate baseline destination and its own tag. Dry-run first and add `--send` after approval. Keep the same `--db` and `--evidence-dir` while reconciling both tags via `faucet-ops status`. Capture the two independent baseline cells once mature. [Upstream faucet-ops reference](https://github.com/ckb-devrel/ckb-faucet/blob/137db5633d1f08530ab5ed0292360e9d74084b22/docs/faucet-ops-cli.md)
5. Once the split outputs are mature, enable the sender against the same database and settle the first claim. Run `refill2` and submit a second claim with another request ID. Poll `GET /api/claims/<id>` and verify both payouts reach `confirmed`. Compare actual input outpoints with the split outputs, the direct refill, and available first-payout change. Check the final queue and in-flight batches with `inventory_snapshot --json`, then run `revoke` and `close`. Keep public transaction hashes, capacities, and statuses with the run report.

The completed trial used the recorded native CKB fee and capacity settings. Current network fees and funding inputs must be checked independently for a new replay.
