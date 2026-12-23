import {
  hex,
  packetData,
  type PacketData,
  type PacketState,
  type QuestExplorerInfo,
} from '../../../../entities/exercise/explorers';
import { QuestPrediction, type QuestButton } from './QuestControls';

function bytesPreview(bytes: readonly number[]): string {
  if (!bytes.length) return '∅';
  const beginning = bytes
    .slice(0, 6)
    .map((byte) => hex(byte))
    .join(' ');
  return bytes.length > 6 ? `${beginning} … (${bytes.length} bytes)` : beginning;
}

function verdictOf(data: PacketData, state: PacketState): string {
  if (data.failure === 'version') return 'Rechazado: versión distinta de 1.';
  if (data.failure === 'largo')
    return `Rechazado: declara ${data.declared} bytes, pero llegaron ${state.size}.`;
  if (data.failure === 'checksum')
    return 'Rechazado: la comprobación recibida no coincide con la calculada.';
  return 'Pasa las comprobaciones representadas en este modelo.';
}

interface ControlByteProps {
  state: PacketState;
  rust: boolean;
  button: QuestButton;
}

const ControlByte = ({ state, rust, button }: ControlByteProps) => {
  const lowBits = rust ? 4 : 5;
  const type = state.control >>> lowBits;
  const low = state.control & ((1 << lowBits) - 1);
  return (
    <div className="qx-control-byte">
      <div className="qx-byte-summary">
        <strong>Byte de control · misión 104</strong>
        <code>{`0x${hex(state.control)} = ${state.control}`}</code>
      </div>
      <div
        className="qx-bit-grid"
        role="group"
        aria-label="Ocho bits del byte de control; cada botón alterna un bit"
      >
        {Array.from({ length: 8 }, (_, index) => {
          const bit = 7 - index;
          const active = Boolean(state.control & (1 << bit));
          const typeField = bit >= lowBits;
          const field = typeField ? 'tipo' : rust ? 'banderas' : 'prioridad';
          return button(
            `bit-${bit}`,
            <>
              <small>{`b${bit} · ${typeField ? 'T' : rust ? 'B' : 'P'}`}</small>
              <strong>{active ? 1 : 0}</strong>
              <span>{1 << bit}</span>
            </>,
            {
              className: `qx-bit ${typeField ? 'qx-type-bit' : 'qx-low-bit'}`,
              pressed: active,
              ariaLabel: `Alternar bit ${bit}, peso ${1 << bit}, campo ${field}, valor actual ${active ? 1 : 0}`,
            },
          );
        })}
      </div>
      <div className="qx-fields">
        <span className="qx-field-type">
          Tipo: <strong>{type}</strong>
          {` · ${8 - lowBits} bits altos`}
        </span>
        <span className="qx-field-low">
          {`${rust ? 'Banderas' : 'Prioridad'}: `}
          <strong>{low}</strong>
          {` · ${lowBits} bits bajos`}
        </span>
      </div>
      <p className="qx-equation">
        <code>{`(${type} << ${lowBits}) | ${low} = ${state.control}`}</code>
      </p>
      <p className="qx-scope">
        {rust
          ? 'En la misión 104 se admiten tipos 0…15. El paquete de la misión 106 exige versión 1: cambiar los bits altos puede hacerlo inválido.'
          : 'Este control de 3+5 bits pertenece a Go-104. La trama de Go-106 usa otra cabecera: una marca fija 0x47. Cambiar este control no modifica esa trama.'}
      </p>
    </div>
  );
};

interface PacketPartProps {
  state: PacketState;
  data: PacketData;
  rust: boolean;
}

const PacketWire = ({ state, data, rust }: PacketPartProps) => (
  <>
    <div className="qx-wire" aria-label="Campos del paquete recibido">
      <div>
        <small>{rust ? 'Cabecera' : 'Marca fija'}</small>
        <code>{rust ? hex(state.control) : '47'}</code>
      </div>
      <div>
        <small>Longitud</small>
        <code>{data.lengthBytes.map((byte) => hex(byte)).join(' ')}</code>
      </div>
      <div className="qx-payload">
        <small>Payload recibido</small>
        <code>{bytesPreview(data.received)}</code>
      </div>
      <div>
        <small>{`${rust ? 'rotl8 + XOR' : 'CRC-32 IEEE'} enviado`}</small>
        <code>{(hex(data.sent, rust ? 2 : 8).match(/.{1,2}/g) ?? []).join(' ')}</code>
      </div>
    </div>
    <p className="qx-length-explanation">
      {rust
        ? `Un byte de longitud: 0x${hex(data.lengthBytes[0])} = ${data.declared}. No hay orden entre varios bytes que elegir.`
        : `Big-endian: 0x${hex(data.lengthBytes[0])} × 256 + 0x${hex(data.lengthBytes[1])} = ${data.declared}. El byte de mayor peso va primero.`}
    </p>
  </>
);

const PacketFaults = ({
  state,
  rust,
  button,
}: Omit<PacketPartProps, 'data'> & { button: QuestButton }) => (
  <div
    className="qx-actions qx-fault-controls"
    role="group"
    aria-label="Simular alteraciones durante la transmisión"
  >
    {button('corrupt', 'Alternar b0 del primer byte', {
      pressed: state.corrupt,
      disabled: state.size === 0,
    })}
    {button('bad-length', 'Alternar b0 de la longitud', { pressed: state.badLength })}
    {!rust && button('reverse-endian', 'Invertir bytes de longitud', { pressed: state.reversed })}
    {button('packet-reset', 'Restaurar paquete')}
  </div>
);

const PacketChecks = ({ state, data, rust }: PacketPartProps) => {
  const digits = rust ? 2 : 8;
  return (
    <>
      <div className="qx-checksum">
        <div>
          <span>Enviado</span>
          <code>{`0x${hex(data.sent, digits)}`}</code>
        </div>
        <span aria-hidden="true">{data.sent === data.computed ? '=' : '≠'}</span>
        <div>
          <span>Calculado</span>
          <code>{`0x${hex(data.computed, digits)}`}</code>
        </div>
      </div>
      <p className="qx-checksum-explanation">
        {rust
          ? `Se calcula a = rotl8(a,1) XOR byte, desde a=0. En Rust-105 entran solo sus datos; en el paquete Rust-106 entran cabecera, longitud y payload. Con este paquete: 0x${hex(data.computed)}.`
          : 'Go-105 y Go-106 usan hash/crc32.ChecksumIEEE sobre el payload. En Go-106 la marca y la longitud se validan por separado; el CRC no las incluye.'}
      </p>
      <div className={`qx-verdict ${data.failure ? 'qx-rejected' : 'qx-accepted'}`}>
        <strong>{verdictOf(data, state)}</strong>
        <span>
          {rust
            ? 'Orden de validación: mínimo → versión → largo exacto → checksum.'
            : 'Orden de validación: mínimo → marca → largo exacto → CRC.'}
        </span>
      </div>
    </>
  );
};

const PACKET_PREDICTIONS = {
  rust: {
    question: '¿qué guarda 0x13 en un formato de 4+4 bits?',
    options: ['Tipo 3, banderas 1', 'Tipo 1, banderas 3', 'Tipo 19, sin banderas'],
    explanation: '0x13 es 0001 0011: el nibble alto vale 1 y el bajo vale 3.',
  },
  go: {
    question: '00 03 leído como uint16 big-endian, ¿cuánto vale?',
    options: ['768', '3', '300'],
    explanation: 'El primer byte pesa 256: 0×256 + 3 = 3. Invertidos, 03 00 representan 768.',
  },
} as const;

interface PacketViewProps {
  state: PacketState;
  info: QuestExplorerInfo;
  button: QuestButton;
}

const PacketView = ({ state, info, button }: PacketViewProps) => {
  const rust = info.language === 'rust';
  const data = packetData(state, info);
  const prediction = PACKET_PREDICTIONS[info.language];
  return (
    <>
      <div className="qx-heading">
        <span className="small-label">EXPLORADOR · BITS Y PROTOCOLOS</span>
        <h3>Desarmá un mensaje.</h3>
        <p>
          Tocá un bit: cada posición pesa el doble de la anterior. Después alterá la longitud o un
          byte recibido y seguí las comprobaciones del receptor.
        </p>
      </div>
      <ControlByte state={state} rust={rust} button={button} />
      <div className="qx-packet-heading">
        <strong>Paquete completo · misión 106</strong>
        <span>{`${state.size + (rust ? 3 : 7)} bytes totales`}</span>
      </div>
      <div className="qx-actions" role="group" aria-label="Elegir tamaño real del payload">
        {(rust ? [0, 3, 6] : [0, 3, 6, 260]).map((size) =>
          button(`size-${size}`, `${size} bytes`, { pressed: state.size === size }),
        )}
      </div>
      <PacketWire state={state} data={data} rust={rust} />
      <PacketFaults state={state} rust={rust} button={button} />
      <PacketChecks state={state} data={data} rust={rust} />
      <QuestPrediction
        prediction={state.prediction}
        question={prediction.question}
        options={prediction.options}
        answer={1}
        explanation={prediction.explanation}
        button={button}
      />
      <p className="qx-scope">
        {`${rust ? 'Esta huella educativa de 8 bits y el CRC-32 IEEE de Go son algoritmos diferentes: no son intercambiables.' : 'CRC-32 IEEE no es la huella de rotación + XOR usada en las misiones Rust.'} Ninguna de estas comprobaciones autentica al emisor. El inspector muestra casos concretos, no demuestra ausencia de colisiones.`}
      </p>
    </>
  );
};

export default PacketView;
