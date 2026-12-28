# ZAP Scanning Report

ZAP by [Checkmarx](https://checkmarx.com/).


## Summary of Alerts

| Risk Level | Number of Alerts |
| --- | --- |
| High | 0 |
| Medium | 0 |
| Low | 2 |
| Informational | 6 |




## Insights

| Level | Reason | Site | Description | Statistic |
| --- | --- | --- | --- | --- |
| Info | Informational | http://host.docker.internal:3000 | Percentage of responses with status code 2xx | 37 % |
| Info | Informational | http://host.docker.internal:3000 | Percentage of responses with status code 4xx | 60 % |
| Info | Informational | http://host.docker.internal:3000 | Percentage of responses with status code 5xx | 1 % |
| Info | Informational | http://host.docker.internal:3000 | Percentage of endpoints with content type application/json | 98 % |
| Info | Informational | http://host.docker.internal:3000 | Percentage of endpoints with method GET | 45 % |
| Info | Informational | http://host.docker.internal:3000 | Percentage of endpoints with method PATCH | 3 % |
| Info | Informational | http://host.docker.internal:3000 | Percentage of endpoints with method POST | 49 % |
| Info | Informational | http://host.docker.internal:3000 | Percentage of endpoints with method PUT | 1 % |
| Info | Informational | http://host.docker.internal:3000 | Count of total endpoints | 51    |







## Alerts

| Name | Risk Level | Number of Instances |
| --- | --- | --- |
| A Server Error response code was returned by the server | Low | 1 |
| Application Error Disclosure | Low | 1 |
| A Client Error response code was returned by the server | Informational | 31 |
| Non-Storable Content | Informational | Systemic |
| Sec-Fetch-Dest Header is Missing | Informational | 4 |
| Sec-Fetch-Mode Header is Missing | Informational | 4 |
| Sec-Fetch-Site Header is Missing | Informational | 4 |
| Sec-Fetch-User Header is Missing | Informational | 4 |




## Alert Detail



### [ A Server Error response code was returned by the server ](https://www.zaproxy.org/docs/alerts/100000/)



##### Low (High)

### Description

A response code of 500 was returned by the server.
This may indicate that the application is failing to handle unexpected input correctly.
Raised by the 'Alert on HTTP Response Code Error' script

* URL: http://host.docker.internal:3000/api/v1/hidrologia/sensores%3FembalseId=embalseId
  * Node Name: `http://host.docker.internal:3000/api/v1/hidrologia/sensores (embalseId)`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `500`
  * Other Info: ``


Instances: 1

### Solution



### Reference



#### CWE Id: [ 388 ](https://cwe.mitre.org/data/definitions/388.html)


#### WASC Id: 20

#### Source ID: 4

### [ Application Error Disclosure ](https://www.zaproxy.org/docs/alerts/90022/)



##### Low (Medium)

### Description

This page contains an error/warning message that may disclose sensitive information like the location of the file that produced the unhandled exception. This information can be used to launch further attacks against the web application. The alert could be a false positive if the error message is found inside a documentation page.

* URL: http://host.docker.internal:3000/api/v1/hidrologia/sensores%3FembalseId=embalseId
  * Node Name: `http://host.docker.internal:3000/api/v1/hidrologia/sensores (embalseId)`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 500 Internal Server Error`
  * Other Info: ``


Instances: 1

### Solution

Review the source code of this page. Implement custom error pages. Consider implementing a mechanism to provide a unique error reference/identifier to the client (browser) while logging the details on the server side and not exposing them to the user.

### Reference



#### CWE Id: [ 550 ](https://cwe.mitre.org/data/definitions/550.html)


#### WASC Id: 13

#### Source ID: 3

### [ A Client Error response code was returned by the server ](https://www.zaproxy.org/docs/alerts/100000/)



##### Informational (High)

### Description

A response code of 400 was returned by the server.
This may indicate that the application is failing to handle unexpected input correctly.
Raised by the 'Alert on HTTP Response Code Error' script

* URL: http://host.docker.internal:3000/api/v1/compuertas/id/simulacion%3FaperturaPct=1.2
  * Node Name: `http://host.docker.internal:3000/api/v1/compuertas/id/simulacion (aperturaPct)`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/dispositivos/configuracion
  * Node Name: `http://host.docker.internal:3000/api/v1/dispositivos/configuracion`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `401`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/emergencias/vigente%3FembalseId=embalseId
  * Node Name: `http://host.docker.internal:3000/api/v1/emergencias/vigente (embalseId)`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/hidrologia/series
  * Node Name: `http://host.docker.internal:3000/api/v1/hidrologia/series`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/maniobras/id
  * Node Name: `http://host.docker.internal:3000/api/v1/maniobras/id`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/hidrologia/sensores/id/estado
  * Node Name: `http://host.docker.internal:3000/api/v1/hidrologia/sensores/id/estado`
  * Method: `PATCH`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios/id
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios/id`
  * Method: `PATCH`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/alertas
  * Node Name: `http://host.docker.internal:3000/api/v1/alertas`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/alertas/id/cerrar
  * Node Name: `http://host.docker.internal:3000/api/v1/alertas/id/cerrar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/alertas/id/confirmar
  * Node Name: `http://host.docker.internal:3000/api/v1/alertas/id/confirmar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/login
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/login`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/mfa/confirmar
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/mfa/confirmar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/mfa/verificar
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/mfa/verificar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/refresh
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/refresh`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `401`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/dispositivos/actuador/ack
  * Node Name: `http://host.docker.internal:3000/api/v1/dispositivos/actuador/ack`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `401`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/dispositivos/lecturas
  * Node Name: `http://host.docker.internal:3000/api/v1/dispositivos/lecturas`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `401`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/emergencias
  * Node Name: `http://host.docker.internal:3000/api/v1/emergencias`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/emergencias/id/levantar
  * Node Name: `http://host.docker.internal:3000/api/v1/emergencias/id/levantar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/gestion-dispositivos
  * Node Name: `http://host.docker.internal:3000/api/v1/gestion-dispositivos`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/gestion-dispositivos/id/revocar
  * Node Name: `http://host.docker.internal:3000/api/v1/gestion-dispositivos/id/revocar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/gestion-dispositivos/id/rotar-clave
  * Node Name: `http://host.docker.internal:3000/api/v1/gestion-dispositivos/id/rotar-clave`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/maniobras
  * Node Name: `http://host.docker.internal:3000/api/v1/maniobras`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/maniobras/id/autorizar
  * Node Name: `http://host.docker.internal:3000/api/v1/maniobras/id/autorizar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/maniobras/id/cancelar
  * Node Name: `http://host.docker.internal:3000/api/v1/maniobras/id/cancelar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/maniobras/id/confirmar-manual
  * Node Name: `http://host.docker.internal:3000/api/v1/maniobras/id/confirmar-manual`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/maniobras/id/ejecutar
  * Node Name: `http://host.docker.internal:3000/api/v1/maniobras/id/ejecutar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/maniobras/id/rechazar
  * Node Name: `http://host.docker.internal:3000/api/v1/maniobras/id/rechazar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/maniobras/id/simular
  * Node Name: `http://host.docker.internal:3000/api/v1/maniobras/id/simular`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `403`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios/id/mfa/restablecer
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios/id/mfa/restablecer`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/gestion-dispositivos/id/configuracion
  * Node Name: `http://host.docker.internal:3000/api/v1/gestion-dispositivos/id/configuracion`
  * Method: `PUT`
  * Parameter: ``
  * Attack: ``
  * Evidence: `400`
  * Other Info: ``


Instances: 31

### Solution



### Reference



#### CWE Id: [ 388 ](https://cwe.mitre.org/data/definitions/388.html)


#### WASC Id: 20

#### Source ID: 4

### [ Non-Storable Content ](https://www.zaproxy.org/docs/alerts/10049/)



##### Informational (Medium)

### Description

The response contents are not storable by caching components such as proxy servers. If the response does not contain sensitive, personal or user-specific information, it may benefit from being stored and cached, to improve performance.

* URL: http://host.docker.internal:3000/api/v1/auth/mfa
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/mfa`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `authorization:`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `authorization:`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios/id
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios/id`
  * Method: `PATCH`
  * Parameter: ``
  * Attack: ``
  * Evidence: `PATCH `
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/mfa/confirmar
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/mfa/confirmar`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `authorization:`
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/refresh
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/refresh`
  * Method: `POST`
  * Parameter: ``
  * Attack: ``
  * Evidence: `authorization:`
  * Other Info: ``

Instances: Systemic


### Solution

The content may be marked as storable by ensuring that the following conditions are satisfied:
The request method must be understood by the cache and defined as being cacheable ("GET", "HEAD", and "POST" are currently defined as cacheable)
The response status code must be understood by the cache (one of the 1XX, 2XX, 3XX, 4XX, or 5XX response classes are generally understood)
The "no-store" cache directive must not appear in the request or response header fields
For caching by "shared" caches such as "proxy" caches, the "private" response directive must not appear in the response
For caching by "shared" caches such as "proxy" caches, the "Authorization" header field must not appear in the request, unless the response explicitly allows it (using one of the "must-revalidate", "public", or "s-maxage" Cache-Control response directives)
In addition to the conditions above, at least one of the following conditions must also be satisfied by the response:
It must contain an "Expires" header field
It must contain a "max-age" response directive
For "shared" caches such as "proxy" caches, it must contain a "s-maxage" response directive
It must contain a "Cache Control Extension" that allows it to be cached
It must have a status code that is defined as cacheable by default (200, 203, 204, 206, 300, 301, 404, 405, 410, 414, 501).

### Reference


* [ https://datatracker.ietf.org/doc/html/rfc7234 ](https://datatracker.ietf.org/doc/html/rfc7234)
* [ https://datatracker.ietf.org/doc/html/rfc7231 ](https://datatracker.ietf.org/doc/html/rfc7231)
* [ https://www.w3.org/Protocols/rfc2616/rfc2616-sec13.html ](https://www.w3.org/Protocols/rfc2616/rfc2616-sec13.html)


#### CWE Id: [ 524 ](https://cwe.mitre.org/data/definitions/524.html)


#### WASC Id: 13

#### Source ID: 3

### [ Sec-Fetch-Dest Header is Missing ](https://www.zaproxy.org/docs/alerts/90005/)



##### Informational (High)

### Description

Specifies how and where the data would be used. For instance, if the value is audio, then the requested resource must be audio data and not any other type of resource.

* URL: http://host.docker.internal:3000/api/v1/usuarios
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios`
  * Method: `GET`
  * Parameter: `Sec-Fetch-Dest`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios/id
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios/id`
  * Method: `PATCH`
  * Parameter: `Sec-Fetch-Dest`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/mfa/confirmar
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/mfa/confirmar`
  * Method: `POST`
  * Parameter: `Sec-Fetch-Dest`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/refresh
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/refresh`
  * Method: `POST`
  * Parameter: `Sec-Fetch-Dest`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``


Instances: 4

### Solution

Ensure that Sec-Fetch-Dest header is included in request headers.

### Reference


* [ https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Dest ](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Dest)


#### CWE Id: [ 352 ](https://cwe.mitre.org/data/definitions/352.html)


#### WASC Id: 9

#### Source ID: 3

### [ Sec-Fetch-Mode Header is Missing ](https://www.zaproxy.org/docs/alerts/90005/)



##### Informational (High)

### Description

Allows to differentiate between requests for navigating between HTML pages and requests for loading resources like images, audio etc.

* URL: http://host.docker.internal:3000/api/v1/usuarios
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios`
  * Method: `GET`
  * Parameter: `Sec-Fetch-Mode`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios/id
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios/id`
  * Method: `PATCH`
  * Parameter: `Sec-Fetch-Mode`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/mfa/confirmar
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/mfa/confirmar`
  * Method: `POST`
  * Parameter: `Sec-Fetch-Mode`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/refresh
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/refresh`
  * Method: `POST`
  * Parameter: `Sec-Fetch-Mode`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``


Instances: 4

### Solution

Ensure that Sec-Fetch-Mode header is included in request headers.

### Reference


* [ https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Mode ](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Mode)


#### CWE Id: [ 352 ](https://cwe.mitre.org/data/definitions/352.html)


#### WASC Id: 9

#### Source ID: 3

### [ Sec-Fetch-Site Header is Missing ](https://www.zaproxy.org/docs/alerts/90005/)



##### Informational (High)

### Description

Specifies the relationship between request initiator's origin and target's origin.

* URL: http://host.docker.internal:3000/api/v1/usuarios
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios`
  * Method: `GET`
  * Parameter: `Sec-Fetch-Site`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios/id
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios/id`
  * Method: `PATCH`
  * Parameter: `Sec-Fetch-Site`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/mfa/confirmar
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/mfa/confirmar`
  * Method: `POST`
  * Parameter: `Sec-Fetch-Site`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/refresh
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/refresh`
  * Method: `POST`
  * Parameter: `Sec-Fetch-Site`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``


Instances: 4

### Solution

Ensure that Sec-Fetch-Site header is included in request headers.

### Reference


* [ https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Site ](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Site)


#### CWE Id: [ 352 ](https://cwe.mitre.org/data/definitions/352.html)


#### WASC Id: 9

#### Source ID: 3

### [ Sec-Fetch-User Header is Missing ](https://www.zaproxy.org/docs/alerts/90005/)



##### Informational (High)

### Description

Specifies if a navigation request was initiated by a user.

* URL: http://host.docker.internal:3000/api/v1/usuarios
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios`
  * Method: `GET`
  * Parameter: `Sec-Fetch-User`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/usuarios/id
  * Node Name: `http://host.docker.internal:3000/api/v1/usuarios/id`
  * Method: `PATCH`
  * Parameter: `Sec-Fetch-User`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/mfa/confirmar
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/mfa/confirmar`
  * Method: `POST`
  * Parameter: `Sec-Fetch-User`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``
* URL: http://host.docker.internal:3000/api/v1/auth/refresh
  * Node Name: `http://host.docker.internal:3000/api/v1/auth/refresh`
  * Method: `POST`
  * Parameter: `Sec-Fetch-User`
  * Attack: ``
  * Evidence: ``
  * Other Info: ``


Instances: 4

### Solution

Ensure that Sec-Fetch-User header is included in user initiated requests.

### Reference


* [ https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-User ](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-User)


#### CWE Id: [ 352 ](https://cwe.mitre.org/data/definitions/352.html)


#### WASC Id: 9

#### Source ID: 3


