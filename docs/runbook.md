# Runbook: following up an installation

What to watch, what each alarm means, and what to do. One installation is one AWS account and
stack (`klasbak-prod` for a school, `klasbak-dev` for testing); run commands with that account's
profile (`export AWS_PROFILE=...`).

## How you hear about problems

| Signal                                 | Comes from                                    | Sent to                                                      |
| -------------------------------------- | --------------------------------------------- | ------------------------------------------------------------ |
| Alarm emails ("ALARM" and later "OK")  | CloudWatch alarms in the stack                | `/klasbak/alarm-email` (confirm the subscription email once) |
| Budget emails at 80% and 100% (prod)   | AWS Budgets                                   | the same address                                             |
| A user mentions "referentie: abc12345" | The app, on unexpected errors                 | you (by phone or email)                                      |
| Security updates for dependencies      | Dependabot pull requests and alerts on GitHub | GitHub notifications                                         |
| Runtime end-of-life, AWS incidents     | AWS Health Dashboard                          | the account's email                                          |

Nothing is logged that identifies a reader: no names, IP addresses or search terms. Logs are kept 30
days in prod, 7 in dev.

## Routine

- **Weekly, 5 minutes per installation:** `scripts/status.sh prod`. It shows the alarms, traffic, errors, the nightly job, costs and the latest
  warnings, and exits with an error when an alarm is on. Merge or close Dependabot pull requests.
- **Monthly:** costs (the budget emails warn, `status.sh` shows the month so far); the "ISBN sources
  failing" query (a book source that keeps failing makes adding books harder); AWS Health notices.
- **Once a year (summer):** check the Lambda runtime is still supported and plan the upgrade to the
  next Node.js LTS (`Runtime` in `infra/template.yaml`); try a backup restore in the test account
  (below); check with the school that the retention period (Instellingen) is still right.

- **When a school switches on Materiaal:** make sure its signed data processing agreement
  ([current version](legal/verwerkersovereenkomst.md)) mentions it
  first (`modules.equipment` in the settings, decision 039). Who had which device is personal data.
- **When a school switches on Schoolfoto’s:** its signed data processing agreement must cover photos of
  pupils first, and a hired photographer is a processor of the school (`modules.photos`, decision
  040). Photos are deleted by the nightly job (the same alarms as the reading history apply); the
  photos bucket (`PhotosBucketName` output) also expires anything older than 400 days, as a safety
  net. Deleting the stack keeps the bucket (it's retained): empty it by hand.
- **When a school switches on Verloren voorwerpen:** its signed data processing agreement must
  mention the module first (`modules.lostFound`, decision 042): an item can name its owner. Closed
  items and their photos (`lost-found/` in the web bucket) are deleted by the nightly job, so the
  alarms of the reading history apply here too.
- **When a school switches on Veiligheid en preventie:** its signed data processing agreement must
  mention the module first (`modules.safety`, decision 046): teachers see a class list with a code,
  without an account. Names are deleted by the nightly job 30 days after an evacuation, so the alarms
  of the reading history apply here too. Avoid deploying during school hours when a drill is planned.
- **After updating an installation from before decision 043:** the public tabs to Verloren
  voorwerpen and Schoolfoto’s appear once an administrator saves Instellingen (or the branding)
  once, which publishes the modules in `branding/branding.json`.

## Alarms

Each alarm email has the alarm's description; the matching section is below.

### The API returned server errors

At least 5 requests ended in a server error (HTTP 5xx) within 5 minutes: users saw "Er ging iets mis
bij ons" with a reference.

1. `scripts/status.sh`, or CloudWatch → Alarms → the alarm's graph: is it one moment or ongoing,
   and which function has errors?
2. Logs Insights → saved query **"Errors and warnings"** (or `status.sh`): the error messages, with
   their reference (`function_request_id`).
3. If a user gave a reference: query **"Find an error by its reference"**, replace `REFERENCE`.
4. X-Ray (CloudWatch → X-Ray traces → traces with errors) shows which call failed, e.g. DynamoDB or
   Cognito.
5. After a deploy: roll back by deploying the previous version (`git checkout <previous tag>`, then
   `npm run deploy:prod && scripts/deploy-web.sh prod`).

The alarm sends "OK" once 5 minutes pass without server errors.

### Rebuilding the search index failed / search index updates gave up

The public catalogue (search, availability) may be out of date; lending itself works normally.

1. Query **"Errors and warnings"**, function `SearchIndexerFunction`.
2. Once fixed, any change to a title (or a loan) rebuilds the complete index.
3. The dead-letter queue keeps the failed events for 14 days. They are only triggers: after a
   successful rebuild, purge them (SQS console → the queue → Purge).

### Removing old reading history failed / did not run for two days

Returned loans older than the retention period are kept longer than promised to the school (privacy;
see the data processing agreement).

1. Query **"Errors and warnings"**, function `RetentionFunction`.
2. "Did not run": check the schedule in EventBridge Scheduler (it runs at 03:00 Brussels time).
3. After fixing, run it once by hand: Lambda console → `RetentionFunction` → Test, with `{}`.

On a new installation this alarm is on ("did not run") until the first night: the job runs at 03:00 and the alarm clears by itself, with an OK email. A function that never runs sends no data at all, so the alarm has to count missing data as a problem.

### Lambda functions were throttled

AWS refused to start more function instances (the account's concurrency limit, 1,000 by default; new
accounts sometimes start lower). Users may have seen errors.

1. CloudWatch → Alarms → the alarm's graph, and Metrics → `AWS/ApiGateway`: which moment and how
   much traffic? A sudden peak can be misuse (the API also limits
   traffic to 50 requests/second).
2. Service Quotas → AWS Lambda → "Concurrent executions": ask for an increase if it's low.

### Budget at 80% or 100%

Usual costs are a few euros per month. Cost Explorer (Billing) shows which service grew. Look for log
volume, many requests (misuse), or resources created by hand outside the stack.

## Investigating

- **`scripts/status.sh <env>`**: alarms, the last 24 hours, the nightly job, costs and the latest
  errors and warnings. There is no CloudWatch dashboard (decision 044); for a graph, open the alarm
  or CloudWatch → Metrics (`AWS/ApiGateway`, `AWS/Lambda`, `Klasbak`).
- **Saved queries** (CloudWatch → Logs Insights → Saved queries, folder `klasbak-<env>`):
  "Errors and warnings", "Find an error by its reference", "Slow requests", "Requests per route and
  status", "ISBN sources failing".
- **Traces** (X-Ray): every request with its calls to DynamoDB, S3 and Cognito, with timings.
- **Who changed what:** every change is written to the audit trail in the table (`AUDIT#…` items,
  kept two years), with the user's id.

## Restoring data

The table has point-in-time recovery: any moment of the last 35 days.

1. DynamoDB console → the table → Backups → Restore to point in time: restore into a new table.
2. Check the restored data, then copy back what's needed, or point the stack's `TABLE_NAME` to the
   new table. Practise this in the test account first.

Files (covers, logo, search index) are in the S3 bucket; the search index can always be rebuilt
from the table, covers can be uploaded again.
