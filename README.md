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

## Tecnologías utilizadas

- JavaScript.
- CSS.
- Chrome Extensions Manifest V3.
- DOM (Document Object Model).

## Integración con Mercado Libre

El proyecto contempla la integración con las API oficiales de Mercado Libre para ampliar las capacidades de consulta y análisis de información comercial.

El uso de estas API estará sujeto a los permisos concedidos, los mecanismos de autenticación y autorización, y las políticas y condiciones establecidas por Mercado Libre.

NIMA no pretende acceder a información privada de vendedores ni recopilar datos restringidos sin autorización.

### Autenticación e inicio de sesión (desarrollo futuro)

En caso de obtener la autorización de Mercado Libre para utilizar sus API oficiales, se desarrollará una nueva etapa de implementación que incorporará un sistema de autenticación para los usuarios de NIMA.

Esta etapa contempla:

- **Inicio de sesión:** incorporación de una interfaz que permita a los usuarios conectar sus cuentas de Mercado Libre.
- **Autorización mediante OAuth 2.0:** implementación del flujo oficial de autorización para que cada usuario conceda los permisos correspondientes.
- **Conexión individual de cuentas:** cada vendedor podrá vincular su propia cuenta y utilizar las funcionalidades habilitadas según los permisos otorgados.
- **Gestión de tokens:** administración segura de los tokens de acceso y actualización necesarios para las consultas a la API.
- **Integración de información:** utilización de los endpoints autorizados para ampliar los datos disponibles en los análisis de publicaciones y mercados.

Estas funcionalidades no forman parte de la versión demostrativa actual. Su desarrollo dependerá de la aprobación de las credenciales y permisos correspondientes por parte de Mercado Libre.

El propósito es que NIMA evolucione hacia una herramienta de inteligencia comercial integrada oficialmente con el ecosistema de Mercado Libre, respetando sus políticas de privacidad, seguridad y uso de API.

## Privacidad y uso de datos

NIMA está diseñado para analizar información disponible en las páginas consultadas por el usuario y, cuando corresponda, información obtenida mediante integraciones oficiales autorizadas.

En futuras versiones, cualquier acceso a información asociada a una cuenta se realizará mediante los mecanismos oficiales de autenticación y autorización de Mercado Libre.

El proyecto busca mantener un uso responsable de la información y respetar las políticas de la plataforma.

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

---
