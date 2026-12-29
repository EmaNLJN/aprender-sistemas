#[derive(Debug, PartialEq)]
enum Problema {
    SinNombre,
    EdadIlegible,
    MuyJoven { le_faltan: i32 },
}

fn inscribir(nombre: &str, edad: &str) -> Result<String, Problema> {
    todo!("tres controles, en orden")
}