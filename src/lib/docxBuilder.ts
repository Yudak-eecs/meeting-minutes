import {
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';
import { type ParsedMeeting, splitRichText } from './markdown';

export const FONT_ZH = '微軟正黑體';

const ZH_FONT = {
  name: FONT_ZH,
  ascii: FONT_ZH,
  hAnsi: FONT_ZH,
  eastAsia: FONT_ZH,
  cs: FONT_ZH,
};

function makeRichRuns(
  text: string,
  sizeHalfPts = 21,
  color = '222222',
  baseBold = false,
): TextRun[] {
  return splitRichText(text).map(
    (seg) =>
      new TextRun({
        text: seg.text,
        bold: baseBold || seg.bold,
        size: sizeHalfPts,
        color,
        font: ZH_FONT,
      }),
  );
}

function makeTableBorders() {
  const border = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'BFBFBF',
  };
  return {
    top: border,
    bottom: border,
    left: border,
    right: border,
    insideHorizontal: border,
    insideVertical: border,
  };
}

function makeCellBorders() {
  const border = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'BFBFBF',
  };
  return {
    top: border,
    bottom: border,
    left: border,
    right: border,
  };
}

function buildStyledTable(headers: string[], rows: string[][]): Table {
  const colCount = Math.max(headers.length, 3);
  const normHeaders = [...headers, '備註', '備註', '備註'].slice(0, colCount);
  const colWidthsPct =
    colCount === 3 ? [18, 62, 20] : Array(colCount).fill(Math.floor(100 / colCount));

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: normHeaders.map(
      (headerText, idx) =>
        new TableCell({
          width: { size: colWidthsPct[idx], type: WidthType.PERCENTAGE },
          shading: { fill: 'DCE6F1', type: ShadingType.CLEAR, color: 'auto' },
          borders: makeCellBorders(),
          margins: { top: 100, bottom: 100, left: 140, right: 140 },
          children: [
            new Paragraph({
              spacing: { before: 20, after: 20 },
              children: [
                new TextRun({
                  text: headerText,
                  bold: true,
                  size: 20,
                  color: '1B365D',
                  font: ZH_FONT,
                }),
              ],
            }),
          ],
        }),
    ),
  });

  const dataRows = rows.map((rowData, rowIdx) => {
    const padded = [...rowData, '', '', ''].slice(0, colCount);
    return new TableRow({
      cantSplit: true,
      children: padded.map(
        (cellText, colIdx) =>
          new TableCell({
            width: { size: colWidthsPct[colIdx], type: WidthType.PERCENTAGE },
            shading:
              rowIdx % 2 === 1
                ? { fill: 'F7FAFC', type: ShadingType.CLEAR, color: 'auto' }
                : undefined,
            borders: makeCellBorders(),
            margins: { top: 90, bottom: 90, left: 140, right: 140 },
            children: [
              new Paragraph({
                spacing: { before: 20, after: 20, line: 280 },
                children: makeRichRuns(cellText, 20, '222222'),
              }),
            ],
          }),
      ),
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: makeTableBorders(),
    rows: [headerRow, ...dataRows],
  });
}

export function createMeetingDocument(parsed: ParsedMeeting): Document {
  const margin = convertMillimetersToTwip(20);
  const children: Array<Paragraph | Table> = [];

  // Title
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 80 },
      children: [
        new TextRun({
          text: `${parsed.topic} - 會議記錄`,
          bold: true,
          size: 40,
          color: '1B365D',
          font: ZH_FONT,
        }),
      ],
    }),
  );

  // Date subtitle with bottom divider border
  children.push(
    new Paragraph({
      spacing: { before: 0, after: 240 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 8,
          color: '1B365D',
          space: 6,
        },
      },
      children: [
        new TextRun({
          text: `會議日期：${parsed.date || '未指定'}`,
          size: 21,
          color: '5A5A5A',
          font: ZH_FONT,
        }),
      ],
    }),
  );

  for (const block of parsed.blocks) {
    if (block.type === 'heading1') {
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 280, after: 100 },
          children: [
            new TextRun({
              text: block.text,
              bold: true,
              size: 28,
              color: '1B365D',
              font: ZH_FONT,
            }),
          ],
        }),
      );
    } else if (block.type === 'heading2') {
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 200, after: 80 },
          children: [
            new TextRun({
              text: block.text,
              bold: true,
              size: 24,
              color: '2B547E',
              font: ZH_FONT,
            }),
          ],
        }),
      );
    } else if (block.type === 'bullet') {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { before: 30, after: 70, line: 300 },
          children: makeRichRuns(block.text, 21, '222222'),
        }),
      );
    } else if (block.type === 'paragraph') {
      children.push(
        new Paragraph({
          spacing: { before: 40, after: 100, line: 312 },
          children: makeRichRuns(block.text, 21, '222222'),
        }),
      );
    } else if (block.type === 'table') {
      children.push(buildStyledTable(block.headers, block.rows));
    }
  }

  return new Document({
    styles: {
      default: {
        document: {
          run: {
            font: ZH_FONT,
            size: 21,
            color: '222222',
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: margin,
              bottom: margin,
              left: margin,
              right: margin,
            },
          },
        },
        children,
      },
    ],
  });
}

export async function buildDocxBlob(parsed: ParsedMeeting): Promise<Blob> {
  const doc = createMeetingDocument(parsed);
  return Packer.toBlob(doc);
}

export async function buildDocxBuffer(parsed: ParsedMeeting): Promise<Buffer> {
  const doc = createMeetingDocument(parsed);
  return Packer.toBuffer(doc);
}
