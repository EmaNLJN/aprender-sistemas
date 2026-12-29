fn tapar(clave: &str) -> String {
    let mut tapada = String::new();
    for _ in clave.chars() {
        tapada.push('*');
    }
    tapada
}