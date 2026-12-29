use std::num::ParseIntError;

fn sumar_papelitos(primero: &str, segundo: &str) -> Result<i32, ParseIntError> {
    let a: i32 = primero.trim().parse()?;
    let b: i32 = segundo.trim().parse()?;
    Ok(a + b)
}