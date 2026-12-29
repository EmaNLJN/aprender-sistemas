use std::fmt::Display;

fn numerar<T: Display>(opciones: &[T]) -> String {
    let mut menu = String::new();
    for (lugar, opcion) in opciones.iter().enumerate() {
        menu.push_str(&format!("{}) {opcion}\n", lugar + 1));
    }
    menu
}