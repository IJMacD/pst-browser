const RTF_COMPRESSION_HEADER_SIZE = 16;
const RTF_DICTIONARY_SIZE = 4096;
const RTF_DICTIONARY_MASK = RTF_DICTIONARY_SIZE - 1;
const LZFU_MAGIC = [0x4c, 0x5a, 0x46, 0x75];
const INITIAL_DICTIONARY = new TextEncoder().encode(
  "{\\rtf1\\ansi\\mac\\deff0\\deftab720{\\fonttbl;}{\\f0\\fnil \\froman \\fswiss \\fmodern \\fscript \\fdecor MS Sans SerifSymbolArialTimes New RomanCourier{\\colortbl\\red0\\green0\\blue0\r\n\\par \\pard\\plain\\f0\\fs20\\b\\i\\u\\tab\\tx"
);

/**
 * @param {unknown} value
 * @returns {value is ArrayBuffer | ArrayBufferView}
 */
function isBuffer(value) {
  return value instanceof ArrayBuffer || ArrayBuffer.isView(value);
}

/**
 * @param {unknown} value
 */
function asBytes(value) {
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }

  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }

  throw new TypeError("Compressed RTF data must be an ArrayBuffer or view");
}

/**
 * @param {unknown} value
 */
export function isLzFuCompressedRtf(value) {
  if (!isBuffer(value)) return false;

  const bytes = asBytes(value);
  return bytes.length >= 12 && LZFU_MAGIC.every((byte, i) => bytes[8 + i] === byte);
}

/**
 * @param {ArrayBuffer | ArrayBufferView} value
 */
export function decompressLzFuRtf(value) {
  const bytes = asBytes(value);

  if (bytes.length < RTF_COMPRESSION_HEADER_SIZE) {
    throw new Error("Compressed RTF header is incomplete");
  }

  if (!LZFU_MAGIC.every((byte, i) => bytes[8 + i] === byte)) {
    throw new Error("Unsupported RTF compression format");
  }

  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const compressedSize = header.getUint32(0, true);
  const rawSize = header.getUint32(4, true);
  const expectedCompressedSize = bytes.length - 4;

  if (compressedSize !== expectedCompressedSize) {
    throw new Error("Compressed RTF size does not match its header");
  }

  const compressedDataLength = bytes.length - RTF_COMPRESSION_HEADER_SIZE;
  if (rawSize > compressedDataLength * 9) {
    throw new Error("Decompressed RTF size is larger than the compressed stream allows");
  }

  const output = new Uint8Array(rawSize);
  const dictionary = new Uint8Array(RTF_DICTIONARY_SIZE);
  dictionary.set(INITIAL_DICTIONARY);

  let outputOffset = 0;
  let inputOffset = RTF_COMPRESSION_HEADER_SIZE;
  let dictionaryOffset = INITIAL_DICTIONARY.length;

  while (outputOffset < rawSize) {
    if (inputOffset >= bytes.length) {
      throw new Error("Compressed RTF stream ended before decompression completed");
    }

    const flags = bytes[inputOffset++];

    for (let bit = 0; bit < 8 && outputOffset < rawSize; bit++) {
      let copyOffset = 0;
      let copyLength = 1;

      if (flags & (1 << bit)) {
        if (inputOffset + 1 >= bytes.length) {
          throw new Error("Compressed RTF reference is incomplete");
        }

        const first = bytes[inputOffset++];
        const second = bytes[inputOffset++];
        copyOffset = (first << 4) | (second >> 4);
        copyLength = (second & 0x0f) + 2;
      } else {
        if (inputOffset >= bytes.length) {
          throw new Error("Compressed RTF literal is missing");
        }
        copyOffset = inputOffset++;
      }

      for (let i = 0; i < copyLength && outputOffset < rawSize; i++) {
        const value = flags & (1 << bit)
          ? dictionary[copyOffset++ & RTF_DICTIONARY_MASK]
          : bytes[copyOffset];

        output[outputOffset++] = value;
        dictionary[dictionaryOffset] = value;
        dictionaryOffset = (dictionaryOffset + 1) & RTF_DICTIONARY_MASK;
      }
    }
  }

  return new TextDecoder("windows-1252").decode(output);
}
