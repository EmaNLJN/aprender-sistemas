#[derive(Clone)]
struct Equipo {
    nombre: String,
    puntos: i32,
    goles: i32,
}

fn tabla(equipos: &[Equipo]) -> Vec<String> {
    todo!("copiar, ordenar, y quedarse con los nombres")
}

// Ya está hecha: para escribir las pruebas más corto.
fn equipo(nombre: &str, puntos: i32, goles: i32) -> Equipo {
    Equipo { nombre: nombre.to_string(), puntos, goles }
}