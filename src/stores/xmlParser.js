import {
  VALUE_TYPE,
  VALUE_STRING_TYPE,
  VALUE_DOUBLE_RANGE_TYPE,
  VALUE_DATE_RANGE_TYPE,
  VALUE_FILE_PATH_TYPE,
  MODE_TYPE,
  SUBSYSTEM_TYPE,
  COMMAND_TYPE
} from './porisNode'
import { hydratePorisModel } from './porisModel'

// Mapping between XML types, as defined on <type> and <destination type="">
// and the common project types
const XMLTypeToPorisType = {
  Value: VALUE_TYPE,
  ValueString: VALUE_STRING_TYPE,
  ValueDoubleRange: VALUE_DOUBLE_RANGE_TYPE,
  ValueDateRange: VALUE_DATE_RANGE_TYPE,
  ValueFilePath: VALUE_FILE_PATH_TYPE,
  Mode: MODE_TYPE,
  SubSystem: SUBSYSTEM_TYPE,
  Command: COMMAND_TYPE,
  PORISValue: VALUE_TYPE,
  PORISValueString: VALUE_STRING_TYPE,
  PORISValueFloat: VALUE_DOUBLE_RANGE_TYPE,
  PORISValueDoubleRange: VALUE_DOUBLE_RANGE_TYPE,
  PORISValueDate: VALUE_DATE_RANGE_TYPE,
  PORISValueFilePath: VALUE_FILE_PATH_TYPE,
  PORISMode: MODE_TYPE,
  PORISNode: SUBSYSTEM_TYPE,
  PORISCmd: COMMAND_TYPE
}

// Foloowing XML tag names used for selecting the elements
const XMLValueTagNames = [
  'value',
  'value-string',
  'value-double-range',
  'value-date',
  'value-file-path'
]

const XMLModeTagName = 'mode'

const XMLSystemTagName = 'sub-system'
const XMLCommandTagName = 'command'

/**
 * Returns the value of text XML, converted to the type defined on the
 * type attribute, or the text it selfif no recognized type is found.
 * @param {*} elm
 * @param {*} tagName
 * @returns
 */
function getFEText(elm, tagName) {
  const elmArray = elm.getElementsByTagName(tagName)
  if (elmArray.length > 0 && elmArray[0].childNodes.length > 0) {
    const type = elmArray[0].getAttribute('type')
    if (type === 'integer') {
      return parseInt(elmArray[0].childNodes[0].nodeValue, 10)
    } else if (type === 'float') {
      return parseFloat(elmArray[0].childNodes[0].nodeValue)
    } else if (type === 'timestamp') {
      return Date.parse(elmArray[0].childNodes[0].nodeValue)
    } else {
      return elmArray[0].childNodes[0].nodeValue
    }
  } else {
    return null
  }
}

function parseDestinations(elm) {
  /*
    <destinations type="array">
      <destination type="PORISMode">
				<id type="integer">557</id>
			</destination>
    </destinations>
  */
  const destsArray = elm.getElementsByTagName('destinations')

  const destinations = []

  if (destsArray.length > 0) {
    const destElmArray = elm.getElementsByTagName('destination')
    if (destElmArray.length > 0) {
      for (const destElm of destElmArray) {
        const type = XMLTypeToPorisType[destElm.getAttribute('type')]
        const id = getFEText(destElm, 'id')

        if (type && type != COMMAND_TYPE) {
          destinations.push({ type, id })
        }
      }
    }
  }

  return destinations.length > 0 ? destinations : null
}

function parseCommandReferences(elm) {
  const commandsArray = elm.getElementsByTagName('commands')
  if (commandsArray.length === 0) return []

  return Array.from(commandsArray[0].getElementsByTagName('command-ref')).map((commandElm) => ({
    type: COMMAND_TYPE,
    id: getFEText(commandElm, 'id')
  }))
}

function parseNodeAttributes(elm) {
  /*
    <node-attributes type="array">
			<node-attribute>
				<content>370.0</content>
				<name>rangeMin(Å)</name>
				<visibility type="boolean">true</visibility>
			</node-attribute>
		</node-attributes>
  */
  const destsArray = elm.getElementsByTagName('node-attributes')

  const nodeAttributes = []

  if (destsArray.length > 0) {
    const destElmArray = elm.getElementsByTagName('node-attribute')
    if (destElmArray.length > 0) {
      for (const destElm of destElmArray) {
        const content = getFEText(destElm, 'content')
        const name = getFEText(destElm, 'name')
        const visibility = getFEText(destElm, 'visibility')

        if (visibility) {
          nodeAttributes.push({ name, content })
        }
      }
    }
  }

  return nodeAttributes.length > 0 ? nodeAttributes : null
}

function parseLabels(elm) {
  /*
    <labels type="array">
      <label>
        <name>Order</name>
        <scope-kind>
          <name>OPMS</name>
        </scope-kind>
      </label>
    </labels>
  */
  const destsArray = elm.getElementsByTagName('labels')

  const labels = []

  if (destsArray.length > 0) {
    const destElmArray = elm.getElementsByTagName('label')
    if (destElmArray.length > 0) {
      for (const destElm of destElmArray) {
        const name = getFEText(destElm, 'name')

        labels.push(name)
        /*
          const scopeKindArray = elm.getElementsByTagName('scope-kind')
          if (scopeKindArray.length > 0) {
            const scopeKind = getFEText(scopeKindArray[0], 'name')
  
            labels.push({ name, scopeKind })
          }
          */
      }
    }
  }

  return labels.length > 0 ? labels[0] : null
}

function parseBasicObject(elm) {
  let id = getFEText(elm, 'id')
  let ident = getFEText(elm, 'ident')
  let name = getFEText(elm, 'name')
  let nodeTypeId = getFEText(elm, 'node-type-id')
  let type = XMLTypeToPorisType[getFEText(elm, 'type')] // Converto from XML type to standard Poris type
  let destinations = parseDestinations(elm)
  let commandReferences = parseCommandReferences(elm)
  let nodeAttributes = parseNodeAttributes(elm)
  let label = parseLabels(elm)

  return {
    id,
    ident,
    name,
    nodeTypeId,
    type,
    destinations,
    commandReferences,
    nodeAttributes,
    label
  }
}

export function parseToPorisModel(store, xmlText) {
  const groups = { values: [], modes: [], subsystems: [], commands: [] }
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlText, 'text/xml')

  /*
      <value>
          <id type="integer">2000000012</id>
          <ident>n0::n0::n0::n1::n2</ident>
          <name>R2000</name>
          <node-type-id type="integer">5</node-type-id>
          <project-id type="integer">13</project-id>
          <type>Value</type>
          <value-formatter-id type="integer" nil="true"/>
          <destinations type="array"/>
          <node-attributes type="array"/>
          <labels type="array"/>
      </value>
  
      <value-double-range>
          <id type="integer">2000000014</id>
          <ident>n0::n0::n0::n2::n0::n0</ident>
          <name>NormalRange</name>
          <node-type-id type="integer">5</node-type-id>
          <project-id type="integer">13</project-id>
          <type>ValueDoubleRange</type>
          <value-formatter-id type="integer">5</value-formatter-id>
          <default-float type="float">1</default-float>
          <rangemax type="float">3600</rangemax>
          <rangemin type="float">0</rangemin>
          <destinations type="array"/>
          <node-attributes type="array"/>
          <labels type="array"/>
      </value-double-range>
  
  
      <value-string>
          <id type="integer">2000000035</id>
          <ident>EX-1860</ident>
          <name>userFilter</name>
          <node-type-id type="integer">5</node-type-id>
          <project-id type="integer">13</project-id>
          <type>ValueString</type>
          <value-formatter-id type="integer" nil="true"/>
          <default-string>mycustomfilter</default-string>
          <destinations type="array"/>
          <node-attributes type="array"/>
          <labels type="array"/>
      </value-string>
  
  
      <value-date>
        <date-max type="timestamp">2040-12-31 23:59:00 UTC</date-max>
        <date-min type="timestamp">2006-02-01 00:00:00 UTC</date-min>
        <default-date type="timestamp">2011-04-09 00:00:00 UTC</default-date>
        <id type="integer">613</id>
        <name>Date</name>
        <node-type-id type="integer">5</node-type-id>
        <project-id type="integer">17</project-id>
        <type>ValueDateRange</type>
        <value-formatter-id type="integer">6</value-formatter-id>
        <labels type="array"/>
        <node-attributes type="array"/>
        <destinations type="array"/>
      </value-date>
  
      <value-file-path>
        <default-string>mypreimagingfile.fits</default-string>
        <file-description>FITS file containing the pre imaging mosaic.</file-description>
        <file-extension>fits</file-extension>
        <id type="integer">628</id>
        <name>PreImagingFile</name>
        <node-type-id type="integer">5</node-type-id>
        <project-id type="integer">17</project-id>
        <type>ValueFilePath</type>
        <value-formatter-id type="integer" nil="true"></value-formatter-id>
        <labels type="array"/>
        <node-attributes type="array"/>
        <destinations type="array"/>
      </value-file-path>
      
  */

  for (const tagName of XMLValueTagNames) {
    let valueElements = xmlDoc.getElementsByTagName(tagName)

    for (const valueElm of valueElements) {
      const basicObj = parseBasicObject(valueElm)

      basicObj['parent'] = null
      let valueFormatterId = getFEText(valueElm, 'value-formatter-id')
      basicObj[valueFormatterId] = valueFormatterId

      const type = basicObj.type

      if (type == VALUE_DOUBLE_RANGE_TYPE) {
        let defaultFloat = getFEText(valueElm, 'default-float')
        let rangemax = getFEText(valueElm, 'rangemax')
        let rangemin = getFEText(valueElm, 'rangemin')

        basicObj['defaultFloat'] = defaultFloat
        basicObj['rangemax'] = rangemax
        basicObj['rangemin'] = rangemin
      } else if (type == VALUE_STRING_TYPE) {
        let defaultString = getFEText(valueElm, 'default-string')

        basicObj['defaultString'] = defaultString
      } else if (type == VALUE_DATE_RANGE_TYPE) {
        let defaultDate = getFEText(valueElm, 'default-date')
        let datemax = getFEText(valueElm, 'date-max')
        let datemin = getFEText(valueElm, 'date-min')

        basicObj['defaultDate'] = defaultDate
        basicObj['datemax'] = datemax
        basicObj['datemin'] = datemin
      } else if (type == VALUE_FILE_PATH_TYPE) {
        let defaultString = getFEText(valueElm, 'default-string')
        let fileDescription = getFEText(valueElm, 'file-description')
        let fileExtension = getFEText(valueElm, 'file-extension')

        basicObj['defaultString'] = defaultString
        basicObj['fileDescription'] = fileDescription
        basicObj['fileExtension'] = fileExtension
      }

      groups.values.push(basicObj)
    }
  }

  /*
    <poris-mode>
      <name>UsePreImaging_Dont150</name>
      <id type="integer">695</id>
      <type>PORISMode</type>
      <node-type-id type="integer">6</node-type-id>
      <ident>id_695</ident>
      <project-id type="integer">0</project-id>
      <labels type="array">
        <label>
          <name>Don't use it (catalog)</name>
          <scope-kind>
            <name>CfgPanel</name>
          </scope-kind>
        </label>
        <label>
          <name>CfgPanel</name>
          <scope-kind>
            <name>Don't use it (catalog)</name>
          </scope-kind>
        </label>
      </labels>
      <destinations type="array">
        <destination type="PORISMode">
          <id type="integer">694</id>
        </destination>
      </destinations>
      <node-attributes type="array"/>
      <default-mode-id type="integer" nil="true"/>
      <default-value-id type="integer" nil="true"/>
    </poris-mode>                 
  */

  const modeElements = xmlDoc.getElementsByTagName(XMLModeTagName)

  for (const modeElm of modeElements) {
    const basicObj = parseBasicObject(modeElm)

    let defaultModeId = getFEText(modeElm, 'default-mode-id')
    let defaultValueId = getFEText(modeElm, 'default-value-id')

    basicObj['defaultModeId'] = defaultModeId
    basicObj['defaultValueId'] = defaultValueId

    groups.modes.push(basicObj)
  }

  const commandElements = xmlDoc.getElementsByTagName(XMLCommandTagName)
  for (const commandElm of commandElements) {
    const basicObj = parseBasicObject(commandElm)
    groups.commands.push(basicObj)
  }

  /*
    <poris-sys>
      <name>OsirisMD</name>
      <id type="integer">534</id>
      <type>PORISSys</type>
      <node-type-id type="integer">4</node-type-id>
      <ident>id_534</ident>
      <project-id type="integer">0</project-id>
      <labels type="array">
        <label>
          <name>Osiris Mask Designer</name>
          <scope-kind>
            <name>CfgPanel</name>
          </scope-kind>
        </label>
        <label>
          <name>CfgPanel</name>
          <scope-kind>
            <name>Osiris Mask Designer</name>
          </scope-kind>
        </label>
      </labels>
      <destinations type="array">
        <destination type="PORISMode">
          <id type="integer">558</id>
        </destination>
      </destinations>
      <node-attributes type="array"/>
      <default-mode-id type="integer">558</default-mode-id>
    </poris-sys>
   */

  const subsystemsElements = xmlDoc.getElementsByTagName(XMLSystemTagName)

  for (const subsElm of subsystemsElements) {
    const basicObj = parseBasicObject(subsElm)

    let defaultModeId = getFEText(subsElm, 'default-mode-id')

    basicObj['defaultModeId'] = defaultModeId

    groups.subsystems.push(basicObj)
  }

  return hydratePorisModel(groups)
}
