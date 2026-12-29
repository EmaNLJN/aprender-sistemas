fn altura_justa(altura: i32) -> Result<&'static str, String> {
    if altura >= 120 {
        Ok("¡arriba!")
    } else {
        Err(format!("te faltan {} centímetros", 120 - altura))
    }
}