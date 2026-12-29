#[derive(Clone)]
struct Equipo {
    nombre: String,
    puntos: i32,
    goles: i32,
}

fn tabla(equipos: &[Equipo]) -> Vec<String> {
    let mut copia = equipos.to_vec();
    copia.sort_by_key(|equipo| (-equipo.puntos, -equipo.goles));
    let mut nombres = vec![];
    for equipo in &copia {
        nombres.push(equipo.nombre.clone());
    }
    nombres
}

// Ya está hecha: para escribir las pruebas más corto.
fn equipo(nombre: &str, puntos: i32, goles: i32) -> Equipo {
    Equipo { nombre: nombre.to_string(), puntos, goles }
}