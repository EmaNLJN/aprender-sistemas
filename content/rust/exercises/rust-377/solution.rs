fn insistir(veces: i32, mut intento: impl FnMut() -> Result<i32, String>) -> Result<i32, String> {
    let mut resultado = intento();
    for _ in 1..veces {
        if resultado.is_err() {
            resultado = intento();
        }
    }
    resultado
}