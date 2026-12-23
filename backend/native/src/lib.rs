//! `dashtor_native`: the CPU-bound pieces of Dashtor's backend that are worth writing in Rust.
//! Only add a function here when a benchmark shows Python is the bottleneck (see docs/architecture/RUST.md).

use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use pyo3::types::PyBytes;

mod flatten;

/// `flatten_ndjson(records_json: bytes, sep: str) -> (ndjson: bytes, rows: int)`; raises ValueError on bad input.
#[pyfunction]
fn flatten_ndjson<'py>(
    py: Python<'py>,
    records: &[u8],
    sep: &str,
) -> PyResult<(Bound<'py, PyBytes>, usize)> {
    // the work touches no Python objects, so other requests keep running meanwhile
    let (out, rows) = py
        .detach(|| flatten::to_ndjson(records, sep))
        .map_err(|e| PyValueError::new_err(e.to_string()))?;
    Ok((PyBytes::new(py, &out), rows))
}

#[pymodule]
fn dashtor_native(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_function(wrap_pyfunction!(flatten_ndjson, module)?)
}
