fn sumar_planilla(planilla: &str) -> Result<i32, String> {
    let mut suma = 0;
    let mut numero = 0;
    for renglon in planilla.lines() {
        numero = numero + 1;
        let limpio = renglon.trim();
        if !limpio.is_empty() {
            match limpio.parse::<i32>() {
                Ok(valor) => suma = suma + valor,
                Err(_) => return Err(format!("renglón {numero}: «{limpio}» no es un número")),
            }
        }
    }
    Ok(suma)
}