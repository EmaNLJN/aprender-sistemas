struct Perro {
    nombre: String,
    edad: i32,
}

fn presentar(perro: &Perro) -> String {
    format!("{} tiene {} años", perro.nombre, perro.edad)
}