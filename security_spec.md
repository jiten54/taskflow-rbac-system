# Firebase Security Specification & Red Team Audit Plan

## 1. Data Invariants
- **Authentication**: A user profile, project, membership, or task can only be read or written by a signed-in user whose identity is verified.
- **Project Access Gate**: A user can only access a Project or its Subcollections (Members, Tasks) if they are registered as a member inside `/projects/{projectId}/members/{uid}` or are the root `ownerId` of the project.
- **Role-Based Workflows**:
  - **Admin Role**: Project members with the `Admin` role (or the project owner) can perform all write operations (creating/editing/deleting tasks, inviting members, updating project metadata).
  - **Member Role**: Project members with the `Member` role can only update task workflows (changing the status field of their assigned tasks or any task in the project) and cannot add members, delete tasks, or modify other fields.
- **Identity Spoofer Guard**: When creating a record, fields such as `ownerId`, `creatorId`, `uid`, and `addedBy` must strictly match the authenticated user's `request.auth.uid`. No user can assign a role or record ownership to another arbitrary ID.
- **Strict Keys**: Document payloads must match exactly their required structures and schema definitions with zero ghost fields or type poisoning anomalies.
- **Temporal Constraints**: Timestamps (`createdAt`, `updatedAt`, `addedAt`) must match `request.time` exactly upon write, matching the server's authoritative clock.

---

## 2. The "Dirty Dozen" Payloads (Aesthetic Anomalies & Privilege Escapes)

### IP-01: Identity Spoofing (Impersonation)
- **Target Collection**: `/users/legit_user_1`
- **Payload**: `{ "uid": "innocent_target_abc", "email": "innocent@victim.com", "displayName": "Attacker Impersonating Victim" }`
- **Context**: Authenticated attacker with uid `hacker_123` trying to overwrite another user's profile database entry.
- **Invariant violated**: UID and data ownership must match authenticated identity exactly.

### IP-02: Self-Assigned Global Admin Rise
- **Target Collection**: `/users/hacker_123`
- **Payload**: `{ "uid": "hacker_123", "email": "hacker@malicious.com", "displayName": "Sneaky Hacker", "role": "Admin" }`
- **Context**: Authenticated standard member attempting to elevate their application-wide privileges to 'Admin' upon registration.
- **Invariant violated**: Self-assumed global roles are forbidden.

### IP-03: Orphaned Project Creation
- **Target Collection**: `/projects/p1`
- **Payload**: `{ "id": "p1", "name": "Stolen Project", "ownerId": "victim_uid", "ownerEmail": "victim@company.com", "createdAt": "2026-05-25T00:00:00Z" }`
- **Context**: User `hacker_123` creating a project, setting the `ownerId` to `victim_uid` to bypass billing or credit boundaries.
- **Invariant violated**: Project `ownerId` must match the actual creator's certified identity.

### IP-04: Out-Of-Project Membership Injection (Backdoor)
- **Target Collection**: `/projects/p1/members/hacker_123`
- **Payload**: `{ "uid": "hacker_123", "email": "spy@spyware.org", "displayName": "Hacker Spy", "role": "Admin", "addedAt": "2026-05-25T00:00:00Z" }`
- **Context**: Hacker (`hacker_123`) attempting to force inject themselves as an `Admin` into project `p1` which they do not belong to.
- **Invariant violated**: Adding members requires existing local member Admin or Owner privilege on the project.

### IP-05: Non-Admin Member Deleting Tasks
- **Target Collection**: `/projects/p1/tasks/t1`
- **Payload**: `[DELETE REQUEST]`
- **Context**: Member `user_99` (who has standard `Member` role in `p1`) submitting a delete request for task `t1` which was created by an Admin.
- **Invariant violated**: Standard members can never delete tasks.

### IP-06: Task Status Lock Bypass
- **Target Collection**: `/projects/p1/tasks/t1`
- **Payload**: `{ "status": "Completed", "title": "Overwritten Hacked Title" }`
- **Context**: Member `user_99` attempting to update task `t1`. However, they are bypassing their specialized workflow restriction (which limits their updates to changing status only) to alter the `title` field.
- **Invariant violated**: Non-Admin members can ONLY update the `status` key.

### IP-07: Future Temporal Hijacking
- **Target Collection**: `/projects/p1`
- **Payload**: `{ "id": "p1", "name": "Terminator Project", "ownerId": "hacker_123", "ownerEmail": "hacker@domain.com", "createdAt": "2050-01-01T00:00:00Z", "updatedAt": "2050-01-01T00:00:00Z" }`
- **Context**: Creating records with pre-dated or future-dated custom timestamps to cheat velocity or sorting indices.
- **Invariant violated**: Timestamps must be tied directly to server-authoritative `request.time`.

### IP-08: Shadow Field Bloating (Ghost Columns)
- **Target Collection**: `/users/user_123`
- **Payload**: `{ "uid": "user_123", "email": "user@mail.com", "displayName": "Profile Name", "isPremiumUser": true }`
- **Context**: Interjecting custom attributes like `isPremiumUser` or `isAdmin` into the profile map that aren't defined in the strict schema.
- **Invariant violated**: Payload size and key definitions must be strict (strict key validation).

### IP-09: Unbounded Denial-of-Wallet ID Injection
- **Target Collection**: `/projects/p1/tasks/this_is_a_very_long_garbage_identifier_calculated_to_fill_internal_buffer_sizes_and_waste_io_cycles_across_the_entire_cluster_for_infinite_amount_of_characters`
- **Payload**: `{ "id": "task_id_long", "projectId": "p1", "title": "Garbage", "status": "Todo", "creatorId": "hacker_123", "createdAt": "2026-05-25T03:00:00Z", "updatedAt": "2026-05-25T03:00:00Z" }`
- **Context**: Submitting documents with gigantic paths/identifiers to deplete database IO bandwidth and memory caches.
- **Invariant violated**: IDs, strings, and collections keys must have mandatory size enforcements (`isValidId`).

### IP-10: Self-Demotion Lock Avoidance
- **Target Collection**: `/projects/p1/members/admin_99`
- **Payload**: `{ "role": "Member" }`
- **Context**: The sole remaining project administrator trying to downgrade their own role to 'Member', leaving the project orphaned without any administrator.
- **Invariant violated**: Safety invariants should block orphaned administrative states (or ensure secure, immutable transitions).

### IP-11: Unauthorized Project Membership Scraping
- **Target Collection**: `/projects/p1/members`
- **Payload**: `[LIST QUERY]`
- **Context**: An authenticated user `outsider_777` listing all members of project `p1` to harvest target corporate emails.
- **Invariant violated**: Access is restricted unless the user is a registered member of the target project parent.

### IP-12: Poisoned Field Type Update
- **Target Collection**: `/projects/p1/tasks/t1`
- **Payload**: `{ "title": 12345, "status": "Todo", "updatedAt": "2026-05-25T03:30:00Z" }`
- **Context**: Submitting incorrect primitive types (sending a double/integer instead of a clear string) to corrupt schema bindings.
- **Invariants violated**: Exact type validation and strict schemas must govern all active writes.
