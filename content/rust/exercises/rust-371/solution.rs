#[derive(Debug, PartialEq)]
enum Problema {
    SinNombre,
    EdadIlegible,
    MuyJoven { le_faltan: i32 },
}

fn inscribir(nombre: &str, edad: &str) -> Result<String, Problema> {
    if nombre.trim().is_empty() {
        return Err(Problema::SinNombre);
    }
    let anios = match edad.trim().parse::<i32>() {
        Ok(numero) => numero,
        Err(_) => return Err(Problema::EdadIlegible),
    };
    if anios < 18 {
        return Err(Problema::MuyJoven { le_faltan: 18 - anios });
    }
    Ok(format!("{nombre} ({anios})"))
}