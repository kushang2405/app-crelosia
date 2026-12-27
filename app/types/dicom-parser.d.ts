declare module 'dicom-parser' {
  export interface DicomElement {
    tag: string;
    vr?: string;
    length: number;
    dataOffset: number;
    encapsulatedPixelData?: boolean;
    fragments?: Array<{ offset: number; position: number; length: number }>;
  }

  export interface DataSet {
    byteArray: Uint8Array;
    elements: Record<string, DicomElement>;
    string(tag: string, index?: number): string | undefined;
    uint16(tag: string, index?: number): number | undefined;
    int16(tag: string, index?: number): number | undefined;
    floatString(tag: string, index?: number): number | undefined;
    intString(tag: string, index?: number): number | undefined;
  }

  export function parseDicom(byteArray: Uint8Array): DataSet;
  export function readEncapsulatedPixelDataFromFragments(
    dataSet: DataSet,
    pixelDataElement: DicomElement,
    startFragmentIndex: number,
    numFragments?: number,
    fragments?: Array<{ offset: number; position: number; length: number }>,
  ): Uint8Array;
  export function readEncapsulatedImageFrame(
    dataSet: DataSet,
    pixelDataElement: DicomElement,
    frameIndex: number,
  ): Uint8Array;
}
