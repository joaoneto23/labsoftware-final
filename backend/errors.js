// formato de erro do TP1 (application/problem+json)
function errors(res, status, title, detail) {
    return res.status(status).type('application/problem+json').json({ status, title, detail });
}

module.exports = { errors };