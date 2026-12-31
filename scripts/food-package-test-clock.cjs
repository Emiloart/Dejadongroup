// Preload only in isolated integration servers. Keep the July start in the
// future even when the suite runs after 2027. Session and request timers tick.
const now = Date.now;
const offset = Date.parse("2027-06-10T10:00:00Z") - now();
Date.now = () => now() + offset;
global.Date = new Proxy(Date, {
  apply: (Date) => new Date(Date.now()).toString(),
  construct: (Date, args, type) => Reflect.construct(Date, args.length ? args : [Date.now()], type)
});
