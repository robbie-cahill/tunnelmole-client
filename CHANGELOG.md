2.5.0
- Add repeatable `--header-override "Name: value"` (`headerOverrides` in the programmatic API) to override or add request headers on the hop from the client to the local server, for example `--header-override "Host: example.test"` for local vhosts
- Framing and hop-by-hop headers cannot be overridden, and overrides do not change the public hostname or certificate

2.3.0
- Automatically reconnect when disconnected from `tunnelmole-service` when a custom subdomain is used (for example, if the server restarts)

2.0.18
Introduce CHANGELOG

2.0.17
Introduce eslint

2.0.16
Add hompeage

2.0.15
Add tests to project
