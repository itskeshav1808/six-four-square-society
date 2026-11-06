# Roadmap
- [x] Helpline and WhatsApp group settings
- [x] Smooth sign-in and payment progress screens
- [x] Optional FIDE rating auto-detection
- [x] Admin Quick Direct Entry for cash, UPI, and bank transfers
- [x] Volunteer scanner repair and manual check-in
- [x] Editable registration form and Entries Sheet
- [x] Show clear volunteer-account errors instead of `{}`
- [x] Official pairing links, pairing-file import, and player board-and-match search
- [x] Hall of Fame and past tournament archive
- [x] Admin ticket control, WhatsApp dispatch, and password reset
- [ ] Venue guide — illustrative map removed for now; page shows "venue details not uploaded yet" until the organizer supplies the real venue layout

## Current approved improvements (in order)
- [x] Repair the volunteer camera scanner (keep scanner target mounted, visible responsive preview area before start, stale-instance cleanup, double-tap guard)
- [x] Improve FIDE lookup (retry with longer timeout), lock rating until FIDE ID verified, manual fallback after failed lookup, verified/self-reported badges for admins
- [x] Add every standard registration field to form visibility controls and show a complete Entries Sheet row
- [x] Add a restricted Chief Arbiter roster portal with selected approved-player fields and Excel export; automatic source sync remains subject to provider-supported API access
- [x] Fix registration visibility (removed batch filter hiding online entries), tournament-specific phone duplicate check, category switching sync, forgotten-password guidance
- [x] Smart pairing-name matching (Lastname, Firstname / titles / side-specific FIDE ID tiebreaker)
- [ ] Registration: report tournament lookup failures accurately and show a clear state when no event is available
- [ ] Grandmaster's Gambit: identical triangular Knights, readable chit reveal, focused five-second shuffle, and paced Queen escape
