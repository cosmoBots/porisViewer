import {
  PorisNode,
  ValueTypes,
  MODE_TYPE,
  SUBSYSTEM_TYPE,
  COMMAND_TYPE,
  VALUE_DOUBLE_RANGE_TYPE
} from './porisNode'

function dereferenceNodeDestinations(JSONmodel, nodes) {
  nodes.forEach((node) => {
    if (node.destinations) {
      // node.destinations.forEach((d) => {
      //   console.log(`${node.id}:${node.name} -> `,d)
      // })

      let derDestinations = node.destinations.map((dest) => {
        const target = JSONmodel.findNode(dest.type, dest.id)
        if (!target) {
          throw new Error(
            `PORIS node ${node.type} ${node.id} references missing ${dest.type} ${JSON.stringify(dest.id)}`
          )
        }
        return target
      })

      node.valuesNodes = derDestinations.filter((dest) => {
        //console.log("dest:", dest)
        return dest.type != MODE_TYPE && dest.type != SUBSYSTEM_TYPE
      })
      node.modesNodes = derDestinations.filter((dest) => dest.type === MODE_TYPE)
      node.subsystemsNodes = derDestinations.filter((dest) => dest.type === SUBSYSTEM_TYPE)
      node.modesNodes.forEach((m) => {
        // console.log(`setting ${node.name} as parent of mode ${m.name}`)
        m.parent = node
      })
      node.subsystemsNodes.forEach((m) => {
        // console.log(`setting ${node.name} as parent of subsystem ${m.name}`)
        m.parent = node
      })
    }
  })
}

function dereferenceDefaultMode(nodes) {
  nodes.forEach((node) => {
    let defMode = null
    if (node.modesNodes && node.modesNodes.length > 0) {
      if (node.defaultModeId) {
        defMode = node.modesNodes.find((m) => m.id === node.defaultModeId)
      } else {
        defMode = node.modesNodes[0]
      }
    }

    node.defaultMode = defMode
  })
}

function dereferenceCommandReferences(model, nodes) {
  nodes.forEach((node) => {
    node.commandsNodes = (node.commandReferences || [])
      .map((command) => model.findNode(command.type, command.id))
      .filter(Boolean)
  })
}

function dereferenceDefaultValue(nodes) {
  nodes.forEach((node) => {
    node.defaultValue =
      node.valuesNodes?.find((value) => value.id === node.defaultValueId) ||
      node.valuesNodes?.[0] ||
      null
  })
}

function installImplicitUnknownModes(model) {
  const unknownIds = new Set()
  model.subsystems.forEach((subsystem) => {
    subsystem.modesNodes ||= []
    const explicitUnknown = subsystem.modesNodes.find(
      (mode) => mode.name?.trim().toLowerCase() === 'unknown'
    )
    const unknown =
      explicitUnknown ||
      new PorisNode({
        id: `unknown:${subsystem.id}`,
        ident: `unknown:${subsystem.ident}`,
        name: 'Unknown',
        label: 'Unknown',
        nodeTypeId: 6,
        type: MODE_TYPE,
        destinations: [],
        hasValues: false,
        hasRealValues: false,
        hasModes: false,
        hasSubsystems: false
      })

    unknown.name = 'Unknown'
    unknown.label = 'Unknown'
    unknown.parent = subsystem
    unknown.destinations = []
    unknown.valuesNodes = []
    unknown.modesNodes = []
    unknown.subsystemsNodes = []
    unknown.commandsNodes = []
    unknown.hasValues = false
    unknown.hasRealValues = false
    unknown.hasModes = false
    unknown.hasSubsystems = false
    unknown.defaultValue = null
    unknown.isImplicitUnknown = true

    subsystem.unknownMode = unknown
    unknownIds.add(unknown.id)
    subsystem.modesNodes = subsystem.modesNodes.filter((mode) => mode !== explicitUnknown)
    if (!model.modes.includes(unknown)) model.modes.push(unknown)

    if (subsystem === model.rootSubsystem) {
      subsystem.modesNodes.unshift(unknown)
      subsystem.defaultMode = unknown
      subsystem.defaultModeId = unknown.id
      subsystem.hasModes = true
    }
  })

  model.modes.forEach((mode) => {
    if (!mode.modesNodes) return

    mode.modesNodes = mode.modesNodes.filter((candidate) => !unknownIds.has(candidate.id))
    mode.hasModes = mode.modesNodes.length > 0
  })
}

function porisNode(row) {
  const kept = row.destinations?.filter(({ type }) => type !== COMMAND_TYPE)
  const destinations = kept?.length ? kept : null
  return new PorisNode({
    ...row,
    destinations,
    hasRealValues: !!destinations?.some(({ type, id }) => ValueTypes.includes(type) && id > 0),
    hasValues: !!destinations?.some(({ type }) => ValueTypes.includes(type)),
    hasModes: !!destinations?.some(({ type }) => type === MODE_TYPE),
    hasSubsystems: !!destinations?.some(({ type }) => type === SUBSYSTEM_TYPE)
  })
}

export function hydratePorisModel(groups) {
  const JSONmodel = {
    values: [],
    modes: [],
    params: [],
    subsystems: [],
    commands: [],

    findNode: function (type, id) {
      let source = null
      if (type == MODE_TYPE) {
        source = this.modes
      } else if (type == SUBSYSTEM_TYPE) {
        source = this.subsystems
      } else if (type == COMMAND_TYPE) {
        source = this.commands
      } else {
        source = this.values
      }

      return source.find((obj) => {
        return obj.id === id
      })
    }
  }

  const referencedSubsystems = new Set()
  for (const [group, rows] of Object.entries(groups)) {
    JSONmodel[group] = rows.map(porisNode)
    for (const row of rows) {
      for (const { type, id } of row.destinations || []) {
        if (type === SUBSYSTEM_TYPE) referencedSubsystems.add(id)
      }
    }
  }
  JSONmodel.rootSubsystem = JSONmodel.subsystems.find((subsys) => {
    return !referencedSubsystems.has(subsys.id)
  })

  dereferenceNodeDestinations(JSONmodel, JSONmodel.modes)
  dereferenceNodeDestinations(JSONmodel, JSONmodel.params)
  dereferenceNodeDestinations(JSONmodel, JSONmodel.subsystems)

  dereferenceDefaultMode(JSONmodel.modes)
  dereferenceDefaultMode(JSONmodel.subsystems)
  dereferenceDefaultValue(JSONmodel.modes)
  dereferenceCommandReferences(JSONmodel, JSONmodel.subsystems)
  installImplicitUnknownModes(JSONmodel)

  return JSONmodel
}

export function loadPorisModelData({ nodes }) {
  const groups = { values: [], modes: [], subsystems: [], commands: [] }
  for (const { labels, ...node } of nodes) {
    const row = {
      ...node,
      label: labels?.[0]?.name || null,
      commandReferences: node.commandReferences || [],
      nodeAttributes: null
    }
    if (node.type === VALUE_DOUBLE_RANGE_TYPE) {
      for (const field of ['defaultFloat', 'rangemin', 'rangemax']) {
        row[field] = node[field] == null ? null : Number(node[field])
      }
    }
    if (ValueTypes.includes(node.type)) {
      row.parent = null
      groups.values.push(row)
    } else if (node.type === MODE_TYPE) {
      groups.modes.push(row)
    } else if (node.type === SUBSYSTEM_TYPE) {
      groups.subsystems.push(row)
    } else if (node.type === COMMAND_TYPE) {
      groups.commands.push(row)
    } else {
      throw new Error(`Unknown PORIS node type: ${node.type}`)
    }
  }
  return hydratePorisModel(groups)
}
