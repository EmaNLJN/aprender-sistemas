fn saludador(nombre: String) -> impl Fn(&str) -> String {
    |momento: &str| format!("Buen {momento}, {nombre}")
}