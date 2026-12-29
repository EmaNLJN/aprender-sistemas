use std::io::{self, BufRead};

fn novedades(cuaderno: impl BufRead) -> io::Result<Vec<String>> {
    let mut lista = vec![];
    for renglon in cuaderno.lines() {
        let renglon = renglon?;
        let limpio = renglon.trim();
        if !limpio.is_empty() && limpio != "todo bien" {
            lista.push(limpio.to_string());
        }
    }
    Ok(lista)
}