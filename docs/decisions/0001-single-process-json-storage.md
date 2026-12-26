# ADR 0001: Keep JSON storage single-process

**Status: Superseded by ADR 0007; current implementation constraint remains active until migration release.**

## Context

The application stores clients, partner accounts, payment records, products, uploads and administrative settings in files. Operations that affect several records depend on a shared in-process mutex and a redo journal. Adding a second writer or application replica bypasses that coordination.

## Historical decision

The application was kept on one application process with a persistent writable data directory. Related changes were placed inside the existing transaction helper and external provider requests remained outside the storage transaction. A cluster, serverless replicas or concurrent maintenance writer against the same directory were prohibited.

## Current status

This describes the implementation that exists today, not the approved target. The JSON adapter remains active until the PostgreSQL migration is completed and released. Until then, retain one application process, one writer, persistent storage, coordinated backups and the existing journal recovery procedure. Do not relax these restrictions merely because ADR 0007 has been accepted.

## Superseding direction

ADR 0007 approves replacing JSON persistence with PostgreSQL before production launch. The new design must preserve transactional boundaries, idempotency, append-only financial records, account-domain separation, authorization scopes and audit semantics while introducing database constraints, indexed access and multi-process-safe transactions.

## Historical consequences

The journal supports recovery of coordinated writes, but it does not provide cross-process locks, database constraints, distributed transactions or multi-host failover. Backups must cover the complete data directory and uploads as one consistent set. Scaling beyond one writer requires replacing or adapting the repository boundary to a transactional shared store before adding replicas.
