# Security Specification: Umar Premium Studio

## 1. Data Invariants

1.  **Identity Integrity**: Products and settings can only be created or modified by a verified administrator.
2.  **Schema Enforcement**: All documents must strictly adhere to the types and constraints defined in `firebase-blueprint.json`.
3.  **Timestamp Accountability**: `products` and `reviews` must have a server-assigned or validated timestamp.
4.  **Admin Exclusivity**: Identity fields (like `ownerId` if used) are immutable.
5.  **PII Isolation**: Admin information is stored in a dedicated `admins` collection with restricted access.
6.  **Public Access**: Visitors can read all public content (products, services, settings, reviews) but cannot modify it.

## 2. The "Dirty Dozen" Payloads (Red Team Test Cases)

| ID | Payload Description | Expected Result | Vulnerability Targeted |
| :--- | :--- | :--- | :--- |
| T1 | Unauthenticated user attempts to update `settings/main`. | `PERMISSION_DENIED` | Authentication bypass |
| T2 | Authenticated non-admin attempts to create a product. | `PERMISSION_DENIED` | Authorization bypass (Privilege Escalation) |
| T3 | Admin attempts to create a product with a 2MB base64 image string. | `PERMISSION_DENIED` | Denial of Wallet (Resource Exhaustion) |
| T4 | Admin attempts to update product `price` to a negative number. | `PERMISSION_DENIED` | Data Integrity (Value Poisoning) |
| T5 | Admin attempts to add a "Shadow Field" `isFeatured: true` to a product. | `PERMISSION_DENIED` | Update-Gap (Shadow Fields) |
| T6 | Public user attempts to delete a user review. | `PERMISSION_DENIED` | Deletion bypass |
| T7 | Admin attempts to inject script tags in the `address` field. | `PERMISSION_DENIED` | XSS / Data Poisoning |
| T8 | Authenticated user attempts to set `adminPass` in `settings`. | `PERMISSION_DENIED` | Identity Spoofing |
| T9 | User attempts to create a review with a 10-star rating. | `PERMISSION_DENIED` | Boundary Violation |
| T10 | Attacker attempts to list all documents in a non-existent collection. | `PERMISSION_DENIED` | Information Leak / Default Allow |
| T11 | User attempts to write to `/admins/{anyId}`. | `PERMISSION_DENIED` | Admin Provisioning Exploit |
| T12 | Admin attempts to change `productId` document path (ID Poisoning). | `PERMISSION_DENIED` | Path variable poisoning |

## 3. Test Runner Concept

A `firestore.rules.test.ts` will verify these payloads.
