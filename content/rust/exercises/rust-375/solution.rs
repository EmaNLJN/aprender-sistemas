fn saludador(nombre: String) -> impl Fn(&str) -> String {
    move |momento: &str| format!("Buen {momento}, {nombre}")
}