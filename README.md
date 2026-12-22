 <div align="center">
  <img src="assets/Logotipo NIMA de analítica y crecimiento.png" width="550" alt="NIMA Logo">
</div>

# NIMA – Intelligence Commerce

### Analiza · Descubre · Vende mejor

**NIMA** es una extensión de Google Chrome desarrollada para facilitar la investigación de mercado y el análisis competitivo de productos en Mercado Libre Colombia.

Su objetivo es proporcionar información estructurada sobre publicaciones, precios, comportamiento comercial y palabras clave, ayudando a vendedores y emprendedores a identificar oportunidades de mercado y tomar decisiones fundamentadas.

---

## Objetivo del proyecto

Desarrollar una herramienta de inteligencia comercial que permita analizar mercados y publicaciones individuales dentro de Mercado Libre, centralizando información relevante para la investigación de productos y competidores.

## Funcionalidades

### 1. Análisis de mercado

Cuando el usuario realiza una búsqueda de productos, NIMA organiza información de las publicaciones visibles:

- Cantidad de publicaciones analizadas.
- Precio promedio de los productos.
- Rango de precios (mínimo y máximo).
- Identificación de palabras clave generales.
- Identificación de palabras clave presentes en publicaciones líderes.
- Clasificación de comisiones por categoría de producto, según los porcentajes configurados.

### 2. Análisis individual de publicaciones

Al ingresar a una publicación, NIMA cambia su interfaz para presentar información específica del producto:

- Información de visitas, cuando esté disponible.
- Unidades vendidas visibles.
- Promedio histórico estimado de unidades vendidas por mes, cuando existan datos suficientes.
- Indicadores comerciales de la publicación.

Los datos que no estén disponibles públicamente se identificarán como no disponibles y podrán incorporarse mediante futuras integraciones autorizadas.

### 3. Visitas mensuales

Al abrir una publicación, NIMA muestra sus visitas de los últimos 30 días y las de los últimos meses. Los datos vienen de la API de Mercado Libre, que permite consultar hasta 150 días. Con el acceso propio de la aplicación solo funciona en las publicaciones de su cuenta dueña: para las de otros vendedores, Mercado Libre responde 403.

Para activarlas:

1. En Render, define `ML_CLIENT_ID`, `ML_CLIENT_SECRET` y `NIMA_API_KEY` (una clave larga que inventas tú).
2. En la extensión, pulsa **Conectar NIMA** dentro del panel y escribe el mismo valor de `NIMA_API_KEY`.

La aplicación de Mercado Libre debe tener activado el flujo Client Credentials y el permiso de lectura de métricas.

### 4. Demanda reciente

El total de ventas no dice si una publicación se vende hoy. Por eso NIMA clasifica su demanda reciente como alta, media o baja con lo que muestra la propia página:

- **Sello «Más vendido»** con su puesto en la categoría: demanda alta.
- **Fechas de las opiniones.** Al pulsar **Revisar demanda reciente**, NIMA ordena las opiniones por «Más recientes» y las cuenta: 10 o más en 30 días es alta, 3 o más en 90 días es media y menos es baja.

Con menos de 5 opiniones muestra «Datos insuficientes». Si Mercado Libre mezcla opiniones de varios países, solo cuenta las de Colombia. Es una señal, no un número de ventas ni de visitas. La API de Mercado Libre responde 403 a las opiniones y a los más vendidos con las credenciales actuales, por eso se leen de la página.

## Tecnologías utilizadas

- JavaScript.
- CSS.
- Chrome Extensions Manifest V3.
- DOM (Document Object Model).

## Integración con las API oficiales de Mercado Libre

NIMA contempla la integración con las API oficiales de Mercado Libre para ampliar sus capacidades de consulta y análisis de información comercial.

La documentación oficial de Mercado Libre contempla recursos que permiten consultar información relacionada con las publicaciones y sus estadísticas de visitas.

### Recursos oficiales relacionados con NIMA

**1. Recurso de visitas (Visits Resource)**

Mercado Libre dispone de un recurso oficial para consultar estadísticas de visitas de publicaciones.

Documentación:
[https://developers.mercadolibre.com.co/es_ar/gestiona-ventas/recurso-de-visitas](https://developers.mercadolibre.com.co/es_ar/gestiona-ventas/recurso-de-visitas)

Entre las funcionalidades documentadas se encuentran:

- Consulta de visitas totales de una publicación.
- Consulta de visitas dentro de rangos de fechas específicos.
- Consulta de visitas agrupadas por intervalos de tiempo.
- Consulta de visitas de publicaciones asociadas a un vendedor.

Estos recursos permiten obtener información como `total_visits` y `results`, que pueden utilizarse para desarrollar indicadores de comportamiento y rendimiento de publicaciones.

**2. Autenticación y autorización mediante OAuth 2.0**

Mercado Libre establece OAuth 2.0 como mecanismo oficial para autorizar aplicaciones que necesitan acceder a recursos de las cuentas de los vendedores.

Documentación:
[https://developers.mercadolibre.com.co/es_co/autenticacion-y-autorizacion](https://developers.mercadolibre.com.co/es_co/autenticacion-y-autorizacion)

Este mecanismo permitirá que, en una futura etapa de desarrollo, cada usuario pueda conectar su propia cuenta de Mercado Libre con NIMA y conceder los permisos correspondientes.

**3. Obtención y administración de Access Tokens**

La API contempla el uso de tokens de acceso para realizar consultas autorizadas, así como mecanismos de actualización de dichos tokens.

Documentación:
[https://developers.mercadolibre.com.co/obtencion-del-access-token](https://developers.mercadolibre.com.co/obtencion-del-access-token)

NIMA implementará estos mecanismos siguiendo los requisitos de seguridad establecidos por Mercado Libre.

### Aplicación de estos recursos en NIMA

La integración permitirá ampliar las funcionalidades actuales de la extensión:

| Recurso                      | Aplicación en NIMA                                        |
| ---------------------------- | --------------------------------------------------------- |
| Visitas totales              | Consultar el número de visitas de publicaciones.          |
| Visitas por fechas           | Analizar el comportamiento durante períodos determinados. |
| Visitas por intervalos       | Identificar tendencias de tráfico.                        |
| Información de publicaciones | Complementar los indicadores comerciales.                 |
| OAuth 2.0                    | Permitir que cada vendedor conecte su cuenta.             |

Los indicadores de ventas mensuales serán estimaciones calculadas a partir de los datos disponibles y no se presentarán como cifras oficiales cuando no exista información suficiente para respaldarlos.

**Importante:** La existencia de estos recursos en la documentación oficial no implica autorización automática para utilizarlos. Su implementación estará sujeta a la aprobación de la aplicación, los permisos concedidos y las condiciones de acceso establecidas por Mercado Libre.

NIMA no pretende acceder a información privada de vendedores ni recopilar datos restringidos sin autorización.

## Autenticación e inicio de sesión (desarrollo futuro)

En caso de obtener la autorización de Mercado Libre para utilizar sus API oficiales, se desarrollará una nueva etapa de implementación que incorporará un sistema de autenticación para los usuarios de NIMA.

Esta etapa contempla:

- **Inicio de sesión:** incorporación de una interfaz que permita a los usuarios conectar sus cuentas de Mercado Libre.
- **Autorización mediante OAuth 2.0:** implementación del flujo oficial de autorización para que cada usuario conceda los permisos correspondientes.
- **Conexión individual de cuentas:** cada vendedor podrá vincular su propia cuenta y utilizar las funcionalidades habilitadas según los permisos otorgados.
- **Gestión de tokens:** administración segura de los tokens de acceso y actualización necesarios para las consultas a la API.
- **Integración de información:** utilización de los endpoints autorizados para ampliar los datos disponibles en los análisis de publicaciones y mercados.

Estas funcionalidades no forman parte de la versión demostrativa actual. Su desarrollo dependerá de la aprobación de los permisos correspondientes por parte de Mercado Libre.

## Privacidad y uso de datos

NIMA está diseñado para analizar información disponible en las páginas consultadas por el usuario y, cuando corresponda, información obtenida mediante integraciones oficiales autorizadas.

En futuras versiones, cualquier acceso a información asociada a una cuenta se realizará mediante los mecanismos oficiales de autenticación y autorización de Mercado Libre.

El proyecto busca mantener un uso responsable de la información y respetar las políticas de la plataforma.

## Demostración del funcionamiento

Se encuentra disponible una demostración en video de la versión funcional actual de NIMA.

**Video de demostración:**

[https://www.youtube.com/watch?v=oAxzRelFWfg](https://www.youtube.com/watch?v=oAxzRelFWfg)

El video presenta las funcionalidades implementadas, la interfaz de análisis y el comportamiento de la extensión durante la navegación por Mercado Libre.

## Estado del proyecto

**En desarrollo.**

Actualmente se trabaja en:

- Mejoras de la interfaz de análisis.
- Diferenciación entre análisis de mercado y análisis individual.
- Validación de datos comerciales.
- Documentación y demostración de las funcionalidades.
- Solicitud de autorización para integrar las API oficiales de Mercado Libre.

Una vez obtenida la autorización correspondiente, se avanzará con el desarrollo del sistema de autenticación y las funcionalidades de integración.

## Desarrollador

**Juan Caro**

Colombia.
