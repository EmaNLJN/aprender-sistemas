fn explicar(orden: u8) -> String {
    let (accion, n): (u8, u8) = todo!("cuántas veces entra 16, y lo que sobra");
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