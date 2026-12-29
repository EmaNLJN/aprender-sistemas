#[derive(PartialEq)]
enum Orden {
    Agregar(String),
    Tachar(usize),
    Ver,
}

fn entender(texto: &str) -> Result<Orden, String> {
    let texto = texto.trim();
    let (palabra, resto) = texto.split_once(' ').unwrap_or((texto, ""));
    let resto = resto.trim();
    match palabra {
        "ver" => Ok(Orden::Ver),
        "agregar" if !resto.is_empty() => Ok(Orden::Agregar(resto.to_string())),
        "tachar" => match resto.parse() {
            Ok(numero) => Ok(Orden::Tachar(numero)),
            Err(_) => Err("¿qué número tacho?".to_string()),
        },
        _ => Err(format!("no entiendo: {texto}")),
    }
}