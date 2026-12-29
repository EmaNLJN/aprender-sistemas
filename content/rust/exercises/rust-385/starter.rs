#[derive(PartialEq, PartialOrd)]
struct Version {
    secundario: i32,
    principal: i32,
}

fn conviene_actualizar(instalada: &Version, disponible: &Version) -> bool {
    disponible > instalada
}