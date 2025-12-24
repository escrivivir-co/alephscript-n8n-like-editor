# Integración con ALEPH Scriptorium

> **Submódulo**: `alephscript-n8n-like-editor`  
> **Rama de integración**: `integration/beta/scriptorium`  
> **Instalado**: 2025-12-24  
> **Plugin objetivo**: `n8n-editor`

---

## Arquitectura del Submódulo

```
alephscript-n8n-like-editor/
├── server.ts                    # Express + Angular SSR (puerto 4000)
├── angular.json                 # Configuración Angular 18
├── package.json                 # Dependencias (Angular, D3, Monaco, MCP)
├── src/
│   ├── app/
│   │   ├── core/
│   │   │   ├── types/           # Definiciones TypeScript
│   │   │   │   ├── mcp.types.ts          # Tipos MCP (tools, resources, prompts)
│   │   │   │   ├── ai-nodes.types.ts     # Tipos de nodos AI (MCP, LLM, RAG, etc.)
│   │   │   │   └── command.types.ts      # Sistema de comandos
│   │   │   ├── services/        # Servicios Angular
│   │   │   │   ├── mcp.service.ts              # Cliente MCP (servidores, tools)
│   │   │   │   ├── mcp-workflow-bridge.ts      # Bridge MCP → Workflow
│   │   │   │   ├── workflow.service.ts         # CRUD de workflows
│   │   │   │   ├── workflow-execution.ts       # Ejecución de nodos
│   │   │   │   ├── undo-redo.service.ts        # Historial de comandos
│   │   │   │   └── validation.service.ts       # Validación de workflows
│   │   │   ├── commands/        # Patrón Command (undo/redo)
│   │   │   └── ai/              # Servicios de IA
│   │   ├── features/
│   │   │   └── workflow-canvas/ # Canvas D3 para diagramas
│   │   ├── shared/
│   │   │   ├── mcp-selector/          # Selector de servidores MCP
│   │   │   ├── mcp-server-dialog/     # Configuración de servidor MCP
│   │   │   ├── mcp-servers-modal/     # Listado de servidores
│   │   │   ├── property-panel/        # Panel de propiedades de nodos
│   │   │   ├── ai-assistant/          # Asistente AI integrado
│   │   │   ├── validation-panel/      # Panel de validación
│   │   │   ├── toolbar/               # Barra de herramientas
│   │   │   └── sidebar/               # Sidebar de nodos
│   │   └── layout/              # Layout de la aplicación
│   └── styles/                  # SCSS global
└── public/                      # Assets estáticos
```

## Tecnologías

| Tecnología | Versión | Uso |
|------------|---------|-----|
| **Angular** | 18.2.x | Framework frontend |
| **Angular Material** | 18.2.x | UI Components |
| **D3.js** | 7.9.x | Canvas de workflows |
| **Monaco Editor** | 0.52.x | Editor de código |
| **Express** | 4.18.x | Server SSR |
| **TypeScript** | 5.5.x | Tipado |

## Dependencias Externas

| Dependencia | Requerido | Propósito |
|-------------|-----------|-----------|
| Node.js 18+ | ✅ | Runtime |
| npm | ✅ | Gestión de paquetes |
| Puerto 4200 (dev) | ⚠️ | Dev server |
| Puerto 4000 (prod) | ⚠️ | SSR server |
| n8n (externo) | ⚠️ | Destino de exports (no requerido para editor) |

---

## Mapeo Ontológico con Scriptorium

### Concepto Central: Conector, no Sustituto

> **Este plugin NO sustituye a n8n**. Es un **conector** que:
> 1. Permite diseñar workflows visualmente en Scriptorium
> 2. Exporta/importa JSON compatible con n8n
> 3. Integra presets MCP y ontologías del Scriptorium
> 4. Facilita la transferencia de datos con `typed-prompting`

### Estructura de Dos Pasos (patrón común)

| Paso | Función | Similar a |
|------|---------|-----------|
| **1. Asistencia** | Transportar ontología, presets, templates al editor | BlocklyEditor, WireEditor, PrologEditor |
| **2. Uso** | Generar/ejecutar lógica de workflows en tiempo real | — |

### Mapeo de Componentes → Agentes

| Componente n8n-editor | Agente Scriptorium | Función |
|-----------------------|-------------------|---------|
| `mcp.service.ts` | @plugin_ox_mcppresets | Gestión de servidores y herramientas MCP |
| `workflow.service.ts` | @plugin_ox_teatro → BOE | Estado de workflow como "escena" |
| `ai-assistant/` | @aleph (vía presets) | Asistencia AI en diseño |
| `validation.service.ts` | @blueflag | Validación de coherencia |
| `workflow-canvas/` | @plugin_ox_argboard → ImpressJS | Visualización de flujos |

### Integración con TypedPrompting

El editor exporta workflows como JSON. Esta salida es **tipada** y puede validarse con TypedPrompting:

```
N8N-Editor → workflow.json → TypedPrompting (validación) → n8n/destino
                    ↑
            ontología Scriptorium
```

**Schema sugerido**: Definir en `ARCHIVO/PLUGINS/TYPED_PROMPTING/schemas/workflow.schema.json`

---

## Puntos de Integración con Scriptorium

### 1. MCP Presets → Servidores MCP

Los presets de `@plugin_ox_mcppresets` se pueden inyectar como servidores MCP en el editor:

```typescript
// Mapeo: Preset → MCPServerNode
{
  aiType: 'mcp-server',
  aiConfig: {
    serverUrl: preset.serverId,
    protocol: 'http',
    discovered: {
      tools: preset.items, // herramientas del preset
      prompts: [preset]    // el preset como prompt
    }
  }
}
```

### 2. ARG_BOARD → Workflow Templates

Los flujos de ARG (obras, monomitos) pueden traducirse a templates de workflow:

- **Estadio → Nodo**: Cada estadio del monomito = nodo del workflow
- **Transición → Connection**: Paso entre estadios = conexión
- **BOE → Workflow State**: Estado del juego = estado del workflow

### 3. Agent Creator → AI Nodes

Los agentes creados con AGENT_CREATOR pueden desplegarse como nodos AI:

- `LLMProviderNode` con systemPrompt del agente
- `MCPToolNode` con presets asignados al agente

### 4. Teatro → Ejecución Visual

La ejecución de workflows puede visualizarse en el Teatro:

- Cada nodo ejecutándose = escena activa
- Progreso del workflow = avance en el monomito

---

## Casos de Uso en Scriptorium

### UC1: Diseñar Workflow para Auditoría

**Actor**: Usuario via @aleph  
**Flujo**:
1. Usuario pide "crear workflow de auditoría"
2. @n8n-editor abre canvas con nodos predefinidos:
   - Input: documento a auditar
   - Blueflag: test de evidencia
   - Blackflag: test de sombras
   - Redflag: test de estructura
   - Output: reporte consolidado
3. Usuario conecta nodos y configura parámetros
4. Exportar a JSON para n8n externo o ejecutar en TypedPrompting

### UC2: Importar Workflow de n8n

**Actor**: Usuario con workflow existente  
**Flujo**:
1. Usuario carga `workflow.json` desde n8n
2. Editor mapea nodos n8n → nodos Scriptorium
3. Presets MCP se asignan automáticamente si hay coincidencia
4. Usuario puede editar y re-exportar

### UC3: Conectar Fuentes Externas

**Actor**: Usuario técnico  
**Flujo**:
1. Configurar servidor MCP externo (Zeus, etc.)
2. Descubrir herramientas disponibles
3. Crear nodos workflow desde herramientas MCP
4. Ejecutar workflow con datos en tiempo real

---

## Gaps Identificados

| Gap | Descripción | Prioridad |
|-----|-------------|-----------|
| **G1** | No hay exportación directa a n8n API | Could (v2) |
| **G2** | Falta validación con TypedPrompting | Should |
| **G3** | No hay templates predefinidos Scriptorium | Must |
| **G4** | Falta integración visual con Teatro | Could |
| **G5** | Monaco Editor sin sintaxis de prompts | Could |

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| Puerto 4200/4000 ocupado | Media | Bajo | Configurar puertos alternativos |
| Angular SSR complejo para usuarios | Baja | Medio | Modo standalone sin SSR |
| Conflicto tipos MCP con Zeus | Baja | Medio | Schemas compartidos vía TypedPrompting |
| Workflows complejos sin validación | Media | Alto | Integrar validation-panel con banderas |

---

## Comandos de Desarrollo

```bash
# Instalar dependencias
cd alephscript-n8n-like-editor
npm install

# Desarrollo (puerto 4200)
npm start

# Build producción
npm run build

# Servidor SSR (puerto 4000)
npm run serve:ssr:n8n-angular-clone
```

## Próximos Pasos

1. **Crear plugin** `.github/plugins/n8n-editor/`
2. **Definir templates** para casos de uso Scriptorium
3. **Integrar presets MCP** como servidores descubribles
4. **Conectar con TypedPrompting** para validación de exports
5. **Publicar bridge** `@plugin_ox_n8neditor`
