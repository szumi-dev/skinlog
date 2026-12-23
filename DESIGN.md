# Skinlog design language

Rules for every card, so they look like one family.

- **Colour:** follow the Home Assistant theme. One accent (`--primary-color`), everything else neutral. Status only where it means something: green ok, yellow soon, red expired. Never a fixed brand colour.
- **Shape:** soft and round. Card radius from the theme, chips as pills, big buttons with 14 px radius.
- **Density:** airy. Tap targets at least 44 px high, generous spacing. Built for a phone with wet hands.
- **Icons:** `mdi` outline icons only, one beside the card title. No emojis.
- **Text:** short, plain sentences, German and English. No jargon.
- **Numbers:** timers and counters big and thin, with a small label underneath.
- **No hint texts:** explanations only where they are really needed (warnings, the not-medical-advice note).
- **Interaction:** choose by tapping, type only numbers and names. One thing per screen where a flow is guided.
- **Cards work alone:** every card finds its sensor by itself, and several profiles are chosen with `entity`.
