fn edad(texto: &str) -> i32 {
    texto.trim().parse().unwrap_or(0)
}