# Security Specification - Infinity Exotics Ops

## 1. Data Invariants
- A `Station` must belong to a valid `ranchId` and have a valid `equipmentType`.
- An `Inspection` must reference a valid `stationId` and `inspectorId`.
- An `Issue` must be created by a signed-in user and reference a valid `stationId`.
- `FreezeEvents` can only be declared and resolved by users with the `manager` role.
- `FreezeChecks` must occur during an active `FreezeEvent` and include a mandatory photo.
- `Alerts` are system-generated and can be read by all staff to ensure operational awareness.
- `UserProfiles` are private to the user, except for managers who can audit staff roles.

## 2. The "Dirty Dozen" Payloads (Targeting Denial)

### P1: Unauthorized Role Escalation
```json
{
  "path": "users/ATTACKER_UID",
  "data": { "role": "manager" },
  "expected": "PERMISSION_DENIED"
}
```

### P2: Orphaned Inspection (Invalid Station)
```json
{
  "path": "inspections/NEW_ID",
  "data": { "stationId": "NON_EXISTENT", "inspectorId": "ATTACKER_UID" },
  "expected": "PERMISSION_DENIED"
}
```

### P3: Freeze Event Hijacking
```json
{
  "path": "freezeEvents/NEW_ID",
  "data": { "title": "Fake Storm", "status": "active", "declaredBy": "Attacker" },
  "auth": { "uid": "HAND_UID", "role": "hand" },
  "expected": "PERMISSION_DENIED"
}
```

### P4: ID Poisoning (Oversized ID)
```json
{
  "path": "stations/VERY_LONG_STRING_OVER_128_CHARS...",
  "data": { "name": "Poisoned Station" },
  "expected": "PERMISSION_DENIED"
}
```

### P5: Metadata Poisoning (Future Timestamps)
```json
{
  "path": "issues/NEW_ID",
  "data": { "reportedAt": "2099-01-01T00:00:00Z" },
  "expected": "PERMISSION_DENIED"
}
```

### P6: Shadow Field Injection
```json
{
  "path": "stations/STATION_ID",
  "data": { "isVerified": true, "name": "Modified" },
  "operation": "update",
  "expected": "PERMISSION_DENIED"
}
```

### P7: PII Leak Attempt (Reading other user private info)
```json
{
  "path": "users/OTHER_USER_UID",
  "auth": { "uid": "ATTACKER_UID" },
  "expected": "PERMISSION_DENIED"
}
```

### P8: Resource Exhaustion (1MB String in Action Taken)
```json
{
  "path": "freezeChecks/NEW_ID",
  "data": { "actionTaken": "REPEATED_LONG_STRING..." },
  "expected": "PERMISSION_DENIED"
}
```

### P9: State Shortcutting (Resolving Issue without ownership)
```json
{
  "path": "issues/ISSUE_ID",
  "data": { "status": "resolved" },
  "auth": { "uid": "NOT_OWNER_UID" },
  "expected": "PERMISSION_DENIED"
}
```

### P10: System Field Tampering
```json
{
  "path": "alerts/ALERT_ID",
  "data": { "message": "System Hijacked" },
  "operation": "update",
  "expected": "PERMISSION_DENIED"
}
```

### P11: Expired Freeze Check (After event resolution)
```json
{
  "path": "freezeChecks/NEW_ID",
  "data": { "eventId": "RESOLVED_EVENT_ID" },
  "expected": "PERMISSION_DENIED"
}
```

### P12: Spoofed Email Admin Access
```json
{
  "auth": { "token": { "email": "richard@rbxvital.com", "email_verified": false } },
  "path": "freezeEvents/NEW_ID",
  "operation": "create",
  "expected": "PERMISSION_DENIED"
}
```
