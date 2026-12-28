# Syn Star Database Backups

## Create a Backup
Run from `backend/`:
```bash
node scripts/backup.js
```
This exports `users` (excluding password hashes and 2FA secrets), `profiles`, `applications`, and `jobs` into a timestamped folder inside `backend/backups/`.

## Restore from Backup
Use `mongoimport` with your `MONGO_URI`:
```bash
mongoimport --uri="$MONGO_URI" --collection=profiles --file=backups/<timestamp>/profiles.json --jsonArray
```
