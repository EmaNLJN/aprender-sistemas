fn etiquetas(cajas: &[&str]) -> Vec<String> {
    cajas.iter().map(|caja| format!("FRÁGIL: {caja}")).collect()
}