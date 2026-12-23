# PDF editor macros

Use this file for an **ordinary PDF** opened in ONLYOFFICE's PDF editor: pages, text added
on top, drawings (watermarks, shapes, images), annotations (comments, highlights,
stamps...), PDF form fields (AcroForm), redaction. In the Playground this is editor "PDF".

A fillable form **designed in ONLYOFFICE's form editor** uses a different API — see
`forms.md`. Verified in editor 10.x: in the PDF editor `doc.GetAllForms()` does not exist
(use `doc.GetAllFields()`), and the document has no `Push()` — content goes onto pages.
Some official samples filed under "pdf-editor" actually use the form API; check a sample's
"Methods used" links (`pdf-api` vs `form-api`/`document-api`) before adapting it.

Lookup: `api-lookup.mjs <search|class|doc> pdf ...`
Full index (do not read whole): https://api.onlyoffice.com/docs/office-api/usage-api/pdf-api/llms.txt
Overview of the PDF object model (fields vs widgets, annotation types):
https://api.onlyoffice.com/docs/office-api/usage-api/pdf-api.md

## Object model

```
Api.GetDocument() → ApiDocument
  GetPagesCount(), GetPage(i) (0-based), AddPage(...), RemovePage(i)
  GetAllFields(), GetFieldByName(name)
  GetSelectedText(), SearchAndRedact(...), ApplyRedact()
ApiPage ── GetAllAnnots(), GetAllDrawings(), GetAllWidgets(),
           AddObject(obj) — adds an annotation, a field or a drawing
Annotations (ApiBaseAnnotation and subclasses): GetClassType() ("textAnnot", "freeTextAnnot",
  "highlightAnnot", ...), GetContents()/SetContents(t), GetAuthorName(), GetSubject(),
  GetFillColor()/SetFillColor(colorObj), GetOpacity()/SetOpacity(), GetRect(), Delete(),
  GetReplies()/AddReply(...)
  Create with Api.CreateTextAnnot([x1, y1, x2, y2]) / CreateFreeTextAnnot / CreateHighlightAnnot / ...
  then page.AddObject(annot)
Fields (ApiBaseField and subclasses): GetClassType() ("textField", "checkboxField",
  "radiobuttonField", "comboboxField", "listboxField", "buttonField", "signatureField"),
  GetFullName()/GetPartialName(), GetValue()/SetValue(string), IsRequired()/SetRequired(b),
  IsReadOnly()/SetReadOnly(b), GetTooltip()/SetTooltip(t), GetAllWidgets(), Delete()
Widgets (visual part of a field, one field can have several): ApiBaseWidget, ApiCheckboxWidget, ...
Drawings: Api.CreateShape(type, w, h, fill, stroke) → shape.SetPosition(x, y) (EMU),
  shape.GetContent().GetElement(0) → paragraph → AddText(); then page.AddObject(shape)
```

## Facts that are easy to get wrong

- Pages are 0-based: `for (let i = 0; i < doc.GetPagesCount(); i++) doc.GetPage(i)`.
- **Field type** comes from `GetClassType()` (e.g. `"checkboxField"`, lowercase *b*) — the
  form editor's `GetFormType()` / `"checkBoxForm"` do not apply here.
- **Field values are strings** (`SetValue("Off")`, `SetValue("text")`); a checkbox/list
  field's `GetValue()` may return a string or an array. Look up the field class page for
  the exact accepted values before setting checkboxes or lists.
- Field name: `GetFullName()` is the hierarchical name (`"address.city"`),
  `GetPartialName()` the last part. Users usually mean the full name.
- Formatting of a field (color, border, font) belongs to its **widgets**
  (`field.GetAllWidgets()`), not to the field itself.
- Sizes/positions of drawings are EMU (36 000 per mm). A4 page ≈ 210 × 297 mm.
- Annotation colors and fills take color objects (`Api.RGB(...)`), not strings.
- Deleting annotations/fields while iterating: collect first or iterate backwards.

## Typical pattern

```javascript
(function () {
  const REPORT_LABEL = "Macro report: highlights removed: ";

  const doc = Api.GetDocument();
  let removed = 0;
  for (let i = 0; i < doc.GetPagesCount(); i++) {
    const annots = doc.GetPage(i).GetAllAnnots();
    for (let j = annots.length - 1; j >= 0; j--) {
      const type = annots[j].GetClassType();
      if (type === "highlightAnnot") {
        annots[j].Delete();
        removed++;
      } else if (type === "textAnnot" && (annots[j].GetContents() || "").indexOf(REPORT_LABEL) === 0) {
        annots[j].Delete();               // the note of an earlier run
      }
    }
  }
  const note = Api.CreateTextAnnot([10, 10, 160, 32]);
  note.SetContents(REPORT_LABEL + removed);
  doc.GetPage(0).AddObject(note);
  console.log("Highlights removed: " + removed);
})();
```

## Related official samples

`api-lookup.mjs samples --editor pdf <words>` — e.g. add watermark to all
pages, delete annotations, remove all drawings, mask card numbers, limit number of
characters, change validation rules, autofit text fields.
