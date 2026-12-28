# FeedBanner

The status row under the scoreboard. It shows only when something is wrong with the data, and shares one box for both cases.

## Anatomy
- Box: `page-surface`, 1px `page-line` border, radius `r`; message left in `caption` size, an action on the right when there is one.
- **No answer**: a live game where ESPN has not answered for more than 90 seconds. Text in `text-main`: "No answer from ESPN for 2 min".
- **Error**: the feed is failing. Same box with a `state-warn` border and `state-warn` message, such as "Offline · retrying in 8s · showing last update", plus the "Retry now" chip.
- Hidden otherwise; it does not show a "Live" or "in sync" line while all is well in a live game.

## Both widths
- Sits in the 640px column under the scoreboard; the chip keeps a 44px tap target.

## Reload banner
- When a page file doesn't arrive or doesn't run, the same look as the chat alert banner is fixed at the top (8px from the edges, below the safe area, `layer-alert`): "Something didn't load · Tap to reload". Tapping reloads the page.
