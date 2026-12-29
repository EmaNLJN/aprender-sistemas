use std::io::{self, BufRead};

fn puede_pasar(mut entrada: impl BufRead) -> io::Result<bool> {
    let mut linea = String::new();
    entrada.read_line(&mut linea)?;
    Ok(linea.trim_end() == "mate amargo")
}