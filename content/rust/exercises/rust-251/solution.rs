fn explicar(orden: u8) -> String {
    let accion = orden / 16;
    let n = orden % 16;
    format!("{} {}", nombre(accion), n)
}

// Ya está hecha: el nombre de cada orden.
fn nombre(accion: u8) -> String {
    let texto = match accion {
        0 => "parar",
        1 => "cargar",
        2 => "sumar",
        3 => "restar",
        4 => "saltar al",
        _ => "¿?",
    };
    String::from(texto)
}