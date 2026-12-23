# Form editor macros (fillable forms built in ONLYOFFICE)

Use this file when the user works with a **fillable form created/edited in ONLYOFFICE's
form editor**: text fields, combo boxes, drop-down lists, checkboxes, radio buttons, date,
picture, complex and signature fields. In the Playground this is editor "Form".

For an **ordinary PDF** (pages, annotations, PDF form fields made elsewhere) read `pdf.md`
instead — the PDF editor has a different API: there `doc.GetAllForms()` does not exist and
you use `doc.GetAllFields()` (verified in editor 10.x). If you can't tell which one the user
has, ask: "Was the form created in ONLYOFFICE (form editor), or is it a PDF from somewhere
else?"

Lookup: `api-lookup.mjs <search|class|doc> form ...` for form classes, and
`... document ...` for everything else — a form document is a text document plus form
fields, so the whole Document API (`document.md`) applies too.
Full index (do not read whole): https://api.onlyoffice.com/docs/office-api/usage-api/form-api/llms.txt

## Object model

```
Api.GetDocument() → ApiDocument
  GetAllForms()                         → all fields (ApiTextForm, ApiCheckBoxForm, ...)
  GetFormsByKey(key) / GetFormsByTag(tag) / GetFormsByRole(role)
  GetFormValueByKey(key)
  GetFormsData() / SetFormsData([...])  → bulk read/write as plain objects {key, value, type, ...}
  ClearAllFields()
  SetFormsHighlight(colorObj) / GetFormsHighlight()
Api.CreateTextForm({...}), CreateCheckBoxForm({...}), CreateComboBoxForm({...}),
    CreateDateForm({...}), CreatePictureForm({...}), CreateComplexForm({...})
  → insert with paragraph.AddElement(form)
Every form (ApiFormBase): GetFormType(), GetFormKey()/SetFormKey(), GetTag(), GetText(),
  GetValue()/SetValue(v), Clear(), IsFilled(), IsRequired()/SetRequired(b),
  SetPlaceholderText(t), SetTipText(t), SetBackgroundColor(colorObj), SetBorderColor(colorObj),
  GetRole()/SetRole(), Delete()
ApiTextForm:      SetText(t), SetCharactersLimit(n), SetAutoFit(b), SetComb(b), ...
ApiCheckBoxForm:  IsChecked(), SetChecked(b), IsRadioButton(), GetRadioGroup()
ApiComboBoxForm:  GetListValues(), SetListValues([...]), SelectListValue(v)
ApiDateForm:      SetFormat("dd.MM.yyyy"), SetTime(...)
```

## Facts that are easy to get wrong

- **An empty field's `GetText()` returns its placeholder text**, so a check based only on
  `GetText()` counts empty fields as filled. Use `IsFilled()`, or compare the text with the
  field's placeholder.
- `IsRequired()` returns `undefined` (not `false`) for a field that was never marked
  required, so test it as truthy/falsy (`if (!form.IsRequired())`), not `=== false`.

- **`GetFormType()` values are exact strings**: `"textForm"`, `"comboBoxForm"`,
  `"dropDownForm"`, `"checkBoxForm"` (capital **B**), `"radioButtonForm"`, `"pictureForm"`,
  `"complexForm"`, `"dateForm"`, `"signatureForm"`. Even an official sample misspells
  `"checkboxForm"` — a typo here silently matches nothing.
- Radio buttons are `ApiCheckBoxForm` objects too; tell them apart with `GetFormType()` or
  `IsRadioButton()`. Several radio buttons share one group key.
- **Key vs tag:** the *key* links fields that must share a value (same key = same data);
  the *tag* is a free label. Users usually call the key "field name".
- Colors are color objects: `form.SetBackgroundColor(Api.RGB(255, 240, 200))`.
- `SetFormsData` is the easiest way to fill many fields from a list of key/value pairs.
- Verify any `Create*Form` property names with `doc form Api.CreateTextForm` — they are
  passed as one object and a misspelled property is ignored without an error.

## Typical pattern

```javascript
(function () {
  const REPORT_LABEL = "Macro report: required fields not filled: ";

  const doc = Api.GetDocument();
  // A second run replaces the earlier report instead of adding another
  doc.GetAllParagraphs().forEach(function (p) {
    if (p.GetText().indexOf(REPORT_LABEL) === 0) p.Delete();
  });
  let empty = 0;
  doc.GetAllForms().forEach(function (form) {
    if (form.IsRequired() && !form.IsFilled()) {
      form.SetBackgroundColor(Api.RGB(255, 200, 200));
      empty++;
    }
  });
  const report = Api.CreateParagraph();
  report.AddText(REPORT_LABEL + empty);
  doc.Push(report);
  console.log("Required fields not filled: " + empty);
})();
```

## Related official samples

The macro samples for forms are listed under the PDF editor folder:
`api-lookup.mjs samples --editor form <words>` — e.g. autofill fields, clear
checkboxes, set placeholder, set USA date format, reset all forms, count form fields,
validate form fields. Check which API each sample uses (its "Methods used" links point to
`form-api`/`document-api` or `pdf-api`) before adapting it.
