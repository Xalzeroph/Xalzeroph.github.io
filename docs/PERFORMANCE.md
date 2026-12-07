# Performance

The committed live model contains 330207 bytes before compression.
This is source size, not network transfer or measured browser latency.
The writer skips unchanged source revisions and unchanged output.
The site has no runtime framework dependency. Browser QA measures
rendering across viewport, language and theme; actual cold/warm latency
and transfer sizes require separate observation.

The browser audit also records Navigation Timing, paint timing and resource
sizes before scripted scrolling or screenshots. Each case uses a fresh browser
context. Reported byte counts are browser-exposed values; cross-origin
resources without timing permission may report zero. These observations are
not CDN latency or field Core Web Vitals.
