# Presentation editor macros

Lookup: `api-lookup.mjs <search|class|doc> presentation ...`
Full index (do not read whole): https://api.onlyoffice.com/docs/office-api/usage-api/presentation-api/llms.txt

## Object model

```
Api ── GetPresentation() → ApiPresentation
       GetSelection() → ApiSelection (GetSlides(), GetShapes(), GetTextRange(), IsEmpty())
       CreateSlide(), CreateShape(type, w, h, fill, stroke), CreateImage(url, w, h),
       CreateParagraph(), CreateSolidFill(color), CreateNoFill(), CreateStroke(width, fill),
       RGB(r,g,b) / HexColor("#RRGGBB") / CreateRGBColor(r,g,b) → color objects
ApiPresentation ── GetSlidesCount(), GetSlideByIndex(i), GetAllSlides(), GetCurrentSlide(),
                   AddSlide(slide), GetMaster(i), GetWidth()/GetHeight() (EMU)
ApiSlide ── GetAllShapes(), GetAllDrawings(), GetAllCharts(), GetAllTables(), GetAllImages(),
            AddObject(drawing), RemoveObject(pos, count), SetBackground(fill), Delete(), GetLayout()
ApiShape (ApiDrawing) ── GetContent() → ApiDocumentContent (null for shapes without text),
                         GetPlaceholder()?.GetType() ("title", "ctrTitle", "body", ...),
                         SetPosition(x, y), SetSize(w, h), Delete()
ApiDocumentContent ── GetAllParagraphs(), GetElement(i), GetElementsCount(), Push(paragraph)
ApiParagraph / ApiRun ── GetText(), AddText(), SetBold, SetFontSize(halfPoints), SetFontFamily,
                         SetColor(colorObj) or SetFill(Api.CreateSolidFill(colorObj)), SetJc(...)
```

## Facts that are easy to get wrong (verified in editor 10.x)

- **Text never lives on the slide directly** — it is inside shapes (text boxes, placeholders)
  and tables. Path: `slide.GetAllShapes()` → `shape.GetContent()` → paragraphs → runs.
  `GetContent()` can return `null` (e.g. a line or picture): check before using.
  Not `GetDocContent()`: it is deprecated since 6.2.
- **Line breaks inside a paragraph** come back as `"\r"` in `GetText()` (the title
  "How They\rThrow Out\ra Challenge" is one paragraph).
- **Sizes and positions are EMU**: 914 400 per inch, 36 000 per mm, 12 700 per point.
  A 16:9 slide is 12 192 000 × 6 858 000; a 4:3 slide 9 144 000 × 6 858 000 — read the real
  size with `presentation.GetWidth()`/`GetHeight()` instead of assuming.
- **Font size in half-points** (`SetFontSize(48)` = 24 pt).
- **Colors**: text color via `SetColor(Api.RGB(...))` or `SetFill(Api.CreateSolidFill(...))`;
  shapes and backgrounds take a *fill* object, not a color: `Api.CreateSolidFill(Api.RGB(...))`.
- **Titles**: identify by placeholder type — `shape.GetPlaceholder()` may be `null`; types
  for titles are `"title"` and `"ctrTitle"` (centered title on title slides).
- Slide indexes are 0-based. When deleting slides or objects in a loop, go backwards.
- Master/layout shapes are not returned by `slide.GetAllShapes()`; branding changes that
  should affect every slide are often better done on `GetMaster(0)` / layouts.

## Typical pattern

```javascript
(function () {
  const REPORT_LABEL = "Macro report: paragraphs updated: ";

  const presentation = Api.GetPresentation();
  const slides = presentation.GetAllSlides();
  let count = 0;
  slides.forEach(function (slide) {
    slide.GetAllShapes().forEach(function (shape) {
      const content = shape.GetContent();
      if (!content) return;
      content.GetAllParagraphs().forEach(function (p) {
        p.SetFontFamily("Arial");
        count++;
      });
    });
  });

  // The report goes to slide 1's speaker notes; a second run replaces it instead of adding another
  const notesPage = slides.length > 0 ? slides[0].GetNotesPage() : null;
  const notesShape = notesPage ? notesPage.GetBodyShape() : null;
  const notes = notesShape ? notesShape.GetContent() : null;
  if (notes) {
    notes.GetAllParagraphs().forEach(function (p) {
      if (p.GetText().indexOf(REPORT_LABEL) === 0) p.Delete();
    });
    const report = Api.CreateParagraph();
    report.AddText(REPORT_LABEL + count);
    notes.Push(report);
  }
  console.log("Paragraphs updated: " + count);
})();
```

`slide.AddNotesText(text)` is shorter, but it cannot find the report of an earlier run, so every
run adds one more.

## Related official samples

`api-lookup.mjs samples --editor presentation <words>` — e.g. apply corporate
branding, change font family and size, format slide titles, remove empty text boxes,
remove duplicate slides, generate outline, create slides from list items, table to chart.
