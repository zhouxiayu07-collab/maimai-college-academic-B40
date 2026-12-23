import {getGradeReport, gradeReportToCsv} from "@/utils/grades";
import {authCheckMiddleware} from "@/utils/middleware";

/**
 * 成绩查询
 * GET /api/grades?secret_key=xxx[&xnm=2025&xqm=12][&format=csv]
 */
export default async function handler(req, res) {
    if (req.method !== 'GET') {
        res.status(405).json({code: 405, message: 'Method Not Allowed.'});
        return;
    }

    const auth = await authCheckMiddleware(req);
    if (auth) {
        res.status(auth.code).json(auth);
        return;
    }

    const {xnm = '', xqm = '', format = 'json'} = req.query;
    try {
        const report = await getGradeReport(String(xnm), String(xqm));
        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename="grades.csv"');
            res.send(gradeReportToCsv(report));
            return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.status(200).json({code: 200, data: report});
    } catch (e) {
        console.error(e);
        res.status(500).json({code: 500, message: e.message});
    }
}
