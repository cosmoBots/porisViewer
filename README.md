# porisViewer

Proyecto para visualizar y editar modelos PORIS desde XML o desde datos suministrados por la aplicación anfitriona.

**Resumen rápido**: la UI está construida con Vue 3 + Vite + Pinia. Los XML se descargan con `axios`, se parsean en el cliente en `src/stores/xmlParser.js` y el modelo resultante se guarda en el store de Pinia (`src/stores/model.js`).

Los contenedores pueden asociar comandos mediante referencias XML en un bloque
`<commands>` separado de `<destinations>`. El visor los presenta como botones
informativos y emite un aviso local al pulsarlos; no ejecuta comandos PORIS en
el servidor.

Cuando un modo activa varios `prValue`, el formulario permite elegir cuál está
activo, sin importar si son enums, flotantes, textos u otros tipos. Si sólo hay
un candidato, omite ese selector. El editor y la validación (incluido el rango
numérico) corresponden al `prValue` elegido; el estado del formulario conserva
por separado ese nodo activo y el dato editable.

Al enfocar un campo numérico con un rango finito aparece un slider flotante
para aproximar el valor. El campo sigue admitiendo teclado y sus flechas de
ajuste fino; ambos controles comparten el mismo dato y los límites del valor
PORIS seleccionado. Escape o salir del control oculta el slider. Usarlo sólo
edita la configuración del formulario: no confirma ni ejecuta comandos.

Para probar este control de forma aislada, ejecutar `npm run test:slider`:
arranca Vite en `127.0.0.1:5189`, lanza `tests/numeric-range-browser.mjs` y
para el servidor al acabar. Usa datos de prueba locales, no un runtime real.

`npm run test:smoke` construye en un directorio temporal el bundle que se
entrega al plugin cosmoSys (`--mode csys-plugin`), comprueba `prod.js` y
`style.css` y monta con él cada `*.xml` de `public/models/` y de
`public/models/osiris/` en Chrome headless.

Ambos tests manejan Chrome con `puppeteer-core`, que no descarga ningún
navegador: necesitan Node 22.12+ y Chrome estable instalado, o la ruta de otro
Chrome o Chromium en `CHROME_BIN`. Chrome tiene 30 s para arrancar
(`CHROME_START_TIMEOUT_MS` cambia ese plazo).

**Requisitos**:
- **Node >=22.12** (el repositorio usa la versión de `.nvmrc`), npm
- Ejecutar `npm install` para instalar dependencias

**Comandos comunes**:
```sh
npm install
npm ci             # instalación reproducible si existe package-lock.json
npm run dev        # servidor de desarrollo (Vite + HMR)
npm run build      # build para producción
npm run preview:prod # preview del build (usa "preview:prod" definido en package.json)
```

**Uso desde pyPORIS**:
```sh
../porispanel.sh --web example/example
```

El lanzador copia el XML generado a `public/runtime/`, arranca Vite en
`127.0.0.1:5173` si hace falta y abre una URL con el parámetro `model`.
También puede abrirse manualmente:

```text
http://127.0.0.1:5173/?model=%2Fruntime%2Fexample_example.xml
```

**Formato**: el código de `src/` y `tests/` se formatea con Prettier
(`.prettierrc.json`). `npm run format` lo aplica y `npm run format:check`, que
también ejecuta la CI, sólo comprueba. Para que `git blame` ignore el commit que
reformateó todo el código, ejecutar una vez en cada clon
`git config blame.ignoreRevsFile .git-blame-ignore-revs`.

**IDE recomendado**: VSCode + Volar (para Vue 3).

**Estructura relevante**:
- **Código de carga/parseo XML**: [src/api/modelLoader.js](src/api/modelLoader.js#L1) y [src/stores/xmlParser.js](src/stores/xmlParser.js#L1)
- **Modelo y estado**: [src/stores/model.js](src/stores/model.js#L1) (Pinia)
- **Clases de nodos**: [src/stores/porisNode.js](src/stores/porisNode.js#L1)
- **Componentes principales**: [src/App-dev.vue](src/App-dev.vue#L1), [src/components/ModelSelector.vue](src/components/ModelSelector.vue#L1), [src/components/InputSystemPanel.vue](src/components/InputSystemPanel.vue#L1), [src/views/ModelXMLView.vue](src/views/ModelXMLView.vue#L1)

### Integrar un modelo en memoria

```js
createPorisViewerPanel('', '#panel', {
  modelData: {
    nodes: [
      { id: 1, type: 'SubSystem', name: 'Telescope',
        destinations: [{ id: 2, type: 'Mode' }] },
      { id: 2, type: 'Mode', name: 'Observation' }
    ]
  }
})
```

Cada destino referencia un nodo por tipo e ID. Los nodos pueden declarar
`defaultModeId`, `defaultValueId`, `commandReferences` y `labels`. Para
`ValueFloat` se usan `rangemin`, `defaultFloat` y `rangemax`; para
`ValueString`, `defaultString`. La carga por URL y la opción `modelXml`
siguen disponibles. Ambas entradas comparten la resolución de referencias y
la inicialización del estado.
`simulation: true` permite ensayar el modelo localmente con las acciones de
runtime deshabilitadas.

**Soporte y diagnóstico**
Para detalles de lentitud, diagnóstico y optimización de rendimiento, revisa `TROUBLESHOOTING.md`.
