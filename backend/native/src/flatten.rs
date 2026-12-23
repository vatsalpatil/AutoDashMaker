//! JSON records -> flat, newline-delimited JSON that DuckDB loads directly.
//! Must behave like `app/core/native.py::flatten` (the pure-Python fallback).
//!
//! Values are never parsed into a tree: each one is a borrowed slice of the input that is copied to the output.

use std::borrow::Cow;

use indexmap::IndexMap;
use serde_json::value::RawValue;

type Object<'a> = IndexMap<String, &'a RawValue>;
type Flat<'a> = IndexMap<String, Cow<'a, str>>;

/// `records` is a compact JSON array; items that are not objects are skipped. Returns NDJSON and the number of rows.
pub fn to_ndjson(records: &[u8], sep: &str) -> serde_json::Result<(Vec<u8>, usize)> {
    let items: Vec<&RawValue> = serde_json::from_slice(records)?;
    let mut out = Vec::with_capacity(records.len());
    let mut flat = Flat::new();
    let mut rows = 0;
    for item in items.into_iter().filter(|item| item.get().starts_with('{')) {
        flat.clear();
        flatten_into(&mut flat, serde_json::from_str(item.get())?, "", sep)?;
        write_line(&mut out, &flat)?;
        rows += 1;
    }
    Ok((out, rows))
}

/// Nested objects become `a<sep>b` columns; lists and empty objects are kept as JSON text.
fn flatten_into<'a>(
    flat: &mut Flat<'a>,
    object: Object<'a>,
    prefix: &str,
    sep: &str,
) -> serde_json::Result<()> {
    for (name, value) in object {
        let key = if prefix.is_empty() {
            name
        } else {
            format!("{prefix}{name}")
        };
        let text = value.get();
        if text.starts_with('{') && text != "{}" {
            flatten_into(
                flat,
                serde_json::from_str(text)?,
                &format!("{key}{sep}"),
                sep,
            )?;
        } else if text.starts_with('{') || text.starts_with('[') {
            flat.insert(key, Cow::Owned(serde_json::to_string(text)?));
        } else {
            flat.insert(key, Cow::Borrowed(text));
        }
    }
    Ok(())
}

fn write_line(out: &mut Vec<u8>, flat: &Flat<'_>) -> serde_json::Result<()> {
    out.push(b'{');
    for (index, (key, value)) in flat.iter().enumerate() {
        if index > 0 {
            out.push(b',');
        }
        serde_json::to_writer(&mut *out, key)?;
        out.push(b':');
        out.extend_from_slice(value.as_bytes());
    }
    out.extend_from_slice(b"}\n");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::to_ndjson;

    fn run(input: &str) -> String {
        let (out, _) = to_ndjson(input.as_bytes(), "_").expect("valid input");
        String::from_utf8(out).expect("utf-8")
    }

    #[test]
    fn should_join_nested_keys_in_their_original_order() {
        assert_eq!(
            run(r#"[{"z":1,"a":{"b":{"c":2}},"d":null}]"#),
            "{\"z\":1,\"a_b_c\":2,\"d\":null}\n"
        );
    }

    #[test]
    fn should_keep_lists_and_empty_objects_as_json_text() {
        assert_eq!(
            run(r#"[{"t":["x"],"e":{}}]"#),
            "{\"t\":\"[\\\"x\\\"]\",\"e\":\"{}\"}\n"
        );
    }

    #[test]
    fn should_let_the_later_of_two_colliding_keys_win() {
        assert_eq!(run(r#"[{"a_b":1,"a":{"b":2}}]"#), "{\"a_b\":2}\n");
    }

    #[test]
    fn should_skip_items_that_are_not_objects() {
        assert_eq!(
            to_ndjson(br#"[1,"x",{"a":1}]"#, ".")
                .expect("valid input")
                .1,
            1
        );
    }

    #[test]
    fn should_reject_input_that_is_not_an_array() {
        assert!(to_ndjson(b"{}", ".").is_err());
    }
}
