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
    todo!("un match sobre la palabra")
}