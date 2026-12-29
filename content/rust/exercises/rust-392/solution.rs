use std::io::{self, BufRead, Write};

fn jugar(secreto: i32, entrada: impl BufRead, salida: &mut impl Write) -> io::Result<i32> {
    let mut intentos = 0;
    for linea in entrada.lines() {
        let linea = linea?;
        match linea.trim().parse::<i32>() {
            Err(_) => writeln!(salida, "eso no es un número")?,
            Ok(numero) => {
                intentos = intentos + 1;
                if numero == secreto {
                    writeln!(salida, "¡ganaste!")?;
                    return Ok(intentos);
                } else if numero < secreto {
                    writeln!(salida, "más")?;
                } else {
                    writeln!(salida, "menos")?;
                }
            }
        }
    }
    Ok(intentos)
}