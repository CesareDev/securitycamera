# Single Raspberry Pi service

Run MediaMTX, the publisher, and the web server under the existing launcher in
`securitycamera.service`.

1. Use the launcher’s existing stack mode with systemd supervising its lifecycle.
2. Transfer the new unit. Stop the previous units for the cutover and disable
   them after the new stream is ready. Restart previously active units if startup
   fails. Keep the existing INI and a documented reference copy.
3. Document source selection, the migration, and commands for the single unit.
   Verify unit syntax, source selection, and the migration paths.
